import { prisma } from "@/lib/db/client";
import { can, campusIdsFor, familyIdsFor, unitIdsFor } from "@/lib/rbac/authorize";
import { mobileAdminScopeOptions } from "@/lib/api/mobile-admin";
import { createProgram, type ProgramScope } from "@/modules/programs/programs.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";
import type { MobileAdminProgramsResponse } from "@nifes/contracts";

function scopeLabel(program: {
  scope: string;
  campus: { name: string } | null;
  unit: { name: string } | null;
  family: { identity: { name: string } } | null;
  dcgGroup: { name: string } | null;
}): string {
  if (program.unit) return program.unit.name;
  if (program.family) return `${program.family.identity.name} forum`;
  if (program.dcgGroup) return program.dcgGroup.name;
  if (program.campus) return `${program.campus.name} campus`;
  return "Both campuses";
}

function canManagePrograms(actor: Parameters<typeof can>[0]): boolean {
  return can(actor, "programs:manage", {}) || campusIdsFor(actor, ["programs:manage"]).length > 0 || unitIdsFor(actor, ["programs:manage"]).length > 0 || familyIdsFor(actor, ["programs:manage"]).length > 0;
}

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  if (!canManagePrograms(session.actor)) return mobileError("FORBIDDEN", 403);

  const all = can(session.actor, "programs:manage", {});
  const campusIds = campusIdsFor(session.actor, ["programs:manage"]);
  const unitIds = unitIdsFor(session.actor, ["programs:manage"]);
  const familyIds = familyIdsFor(session.actor, ["programs:manage"]);
  const [programs, options] = await Promise.all([
    prisma.program.findMany({
      where: all
        ? {}
        : {
            OR: [
              ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
              ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
              ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
            ],
          },
      include: {
        campus: { select: { name: true } },
        unit: { select: { name: true, campus: { select: { name: true } } } },
        family: { select: { identity: { select: { name: true } }, campus: { select: { name: true } } } },
        dcgGroup: { select: { name: true } },
      },
      orderBy: { startsAt: "desc" },
      take: 100,
    }),
    mobileAdminScopeOptions(session.actor, "programs:manage"),
  ]);

  const response: MobileAdminProgramsResponse = {
    programs: programs.map((program) => ({
      id: program.id,
      title: program.title,
      description: program.description,
      scope: program.scope,
      status: program.status,
      startsAt: program.startsAt.toISOString(),
      endsAt: program.endsAt?.toISOString() ?? null,
      venue: program.venue,
      campusName: program.campus?.name ?? program.unit?.campus.name ?? program.family?.campus.name ?? null,
      scopeLabel: scopeLabel(program),
      attendanceEnabled: program.attendanceEnabled,
    })),
    options: {
      ...options,
      scopes: [
        ...(all ? ["BOTH_CAMPUSES"] : []),
        ...(options.campuses.length ? ["CAMPUS"] : []),
        ...(options.units.length ? ["UNIT"] : []),
        ...(options.families.length ? ["FAMILY"] : []),
        ...(options.dcgGroups.length ? ["DCG"] : []),
      ],
    },
  };
  return mobileJson(response);
}

export async function POST(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  if (!canManagePrograms(session.actor)) return mobileError("FORBIDDEN", 403);

  const body = (await request.json().catch(() => null)) as
    | {
        title?: string;
        description?: string;
        scope?: string;
        campusId?: string;
        unitId?: string;
        familyId?: string;
        dcgGroupId?: string;
        startsAt?: string;
        endsAt?: string | null;
        venue?: string;
        attendanceEnabled?: boolean;
        createLinkedAnnouncement?: boolean;
      }
    | null;
  if (!body?.title?.trim()) return mobileError("TITLE_REQUIRED", 400);
  if (!body.startsAt) return mobileError("START_REQUIRED", 400);
  const startsAt = new Date(body.startsAt);
  if (Number.isNaN(startsAt.getTime())) return mobileError("INVALID_START", 400);
  const endsAt = body.endsAt ? new Date(body.endsAt) : null;
  if (endsAt && Number.isNaN(endsAt.getTime())) return mobileError("INVALID_WINDOW", 400);
  const scope = (body.scope ?? "CAMPUS") as ProgramScope;
  if (!["BOTH_CAMPUSES", "CAMPUS", "UNIT", "FAMILY", "DCG"].includes(scope)) return mobileError("INVALID_SCOPE", 400);

  const result = await createProgram(session.actor, {
    title: body.title,
    description: body.description,
    scope,
    campusId: body.campusId,
    unitId: body.unitId,
    familyId: body.familyId,
    dcgGroupId: body.dcgGroupId,
    startsAt,
    endsAt: endsAt ?? undefined,
    venue: body.venue,
    attendanceEnabled: body.attendanceEnabled !== false,
    createLinkedAnnouncement: body.createLinkedAnnouncement === true,
    publishLinkedAnnouncement: body.createLinkedAnnouncement === true,
  });
  if (!result.ok) {
    const status = result.reason === "FORBIDDEN" ? 403 : 400;
    return mobileError(result.reason, status);
  }
  return mobileJson({ ok: true, programId: result.programId }, { status: 201 });
}
