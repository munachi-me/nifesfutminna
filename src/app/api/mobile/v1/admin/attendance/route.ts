import { prisma } from "@/lib/db/client";
import { can, campusIdsFor, familyIdsFor, unitIdsFor } from "@/lib/rbac/authorize";
import { checkInUrl, listSessionsForActor, openSession } from "@/modules/attendance/attendance.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";
import type { MobileAdminAttendanceResponse } from "@nifes/contracts";

function canManageAttendance(actor: Parameters<typeof can>[0]): boolean {
  return can(actor, "attendance:manage", {}) || campusIdsFor(actor, ["attendance:manage"]).length > 0 || unitIdsFor(actor, ["attendance:manage"]).length > 0 || familyIdsFor(actor, ["attendance:manage"]).length > 0;
}

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  if (!canManageAttendance(session.actor)) return mobileError("FORBIDDEN", 403);

  const all = can(session.actor, "attendance:manage", {});
  const campusIds = campusIdsFor(session.actor, ["attendance:manage"]);
  const unitIds = unitIdsFor(session.actor, ["attendance:manage"]);
  const familyIds = familyIdsFor(session.actor, ["attendance:manage"]);
  const sessions = await listSessionsForActor(session.actor);
  const tokens = sessions.length
    ? await prisma.attendanceQrToken.findMany({ where: { sessionId: { in: sessions.map((item) => item.id) } }, select: { sessionId: true, token: true } })
    : [];
  const tokenBySession = new Map(tokens.map((token) => [token.sessionId, token.token]));
  const programs = await prisma.program.findMany({
    where: {
      attendanceEnabled: true,
      status: { in: ["SCHEDULED", "ONGOING"] },
      ...(all
        ? {}
        : {
            OR: [
              ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
              ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
              ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
            ],
          }),
    },
    include: { campus: { select: { name: true } } },
    orderBy: { startsAt: "desc" },
    take: 100,
  });

  const response: MobileAdminAttendanceResponse = {
    sessions: sessions.map((item) => ({
      id: item.id,
      title: item.title ?? item.program.title,
      status: item.status,
      windowStart: item.windowStart.toISOString(),
      windowEnd: item.windowEnd.toISOString(),
      programId: item.programId,
      programTitle: item.program.title,
      campusKey: item.campus?.key ?? item.program.campus?.key ?? item.program.unit?.campus.key ?? item.program.family?.campus.key ?? null,
      checkIns: item._count.records,
      corrections: item._count.corrections,
      checkInUrl: tokenBySession.has(item.id) ? checkInUrl(tokenBySession.get(item.id)!) : null,
    })),
    programs: programs.map((program) => ({
      id: program.id,
      title: program.title,
      startsAt: program.startsAt.toISOString(),
      scope: program.scope,
      campusName: program.campus?.name ?? null,
    })),
  };
  return mobileJson(response);
}

export async function POST(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  if (!canManageAttendance(session.actor)) return mobileError("FORBIDDEN", 403);

  const body = (await request.json().catch(() => null)) as
    | { programId?: string; windowStart?: string; windowEnd?: string; title?: string }
    | null;
  if (!body?.programId) return mobileError("PROGRAM_REQUIRED", 400);
  if (!body.windowStart || !body.windowEnd) return mobileError("WINDOW_REQUIRED", 400);
  const windowStart = new Date(body.windowStart);
  const windowEnd = new Date(body.windowEnd);
  if (Number.isNaN(windowStart.getTime()) || Number.isNaN(windowEnd.getTime()) || windowEnd <= windowStart) {
    return mobileError("INVALID_WINDOW", 400);
  }

  const result = await openSession({
    actor: session.actor,
    programId: body.programId,
    windowStart,
    windowEnd,
    title: body.title,
  });
  if (!result.ok) {
    const status = result.reason === "FORBIDDEN" ? 403 : result.reason === "PROGRAM_NOT_FOUND" ? 404 : 400;
    return mobileError(result.reason, status);
  }
  return mobileJson({ ok: true, sessionId: result.sessionId, checkInUrl: checkInUrl(result.token) }, { status: 201 });
}
