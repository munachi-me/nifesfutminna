import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can } from "@/lib/rbac/authorize";
import type { Actor } from "@/lib/rbac/authorize";

export type ProgramScope = "CENTRAL" | "CAMPUS" | "UNIT" | "FAMILY" | "DCG" | "ZONAL";

/** Configurable approval routing (spec 5.5/7.4) - never hard-coded to one approver. */
export function approvalAuthorityFor(scope: ProgramScope): "central" | "campus" | "unit_head" | "family_leadership" | "dcg_leadership" {
  switch (scope) {
    case "CENTRAL": return "central";
    case "CAMPUS": return "campus";
    case "UNIT": return "unit_head";
    case "FAMILY": return "family_leadership";
    case "DCG": return "dcg_leadership";
    case "ZONAL": return "central"; // configured per zonal program
  }
}

export async function createProgram(params: {
  actor: Actor; data: {
    title: string; description?: string; scope: ProgramScope;
    campusId?: string; unitId?: string; familyId?: string; dcgGroupId?: string;
    startsAt: Date; endsAt?: Date; isRecurring?: boolean; recurrenceRule?: string;
    capacity?: number; requiresRegistration?: boolean; visibility?: "PUBLIC" | "MEMBERS";
    venues?: string[];
  };
}) {
  const { data, actor } = params;
  const scopePermission =
    data.scope === "CENTRAL" ? "programs:manage" : "programs:manage";
  const scopeArg =
    data.scope === "CAMPUS" ? { campusId: data.campusId }
    : data.scope === "UNIT" ? { unitId: data.unitId }
    : data.scope === "FAMILY" ? { familyId: data.familyId }
    : data.scope === "DCG" ? { dcgGroupId: data.dcgGroupId }
    : {};

  if (!can(actor, scopePermission as never, scopeArg)) return { ok: false as const, reason: "FORBIDDEN" };

  const program = await prisma.program.create({
    data: {
      title: data.title,
      description: data.description,
      scope: data.scope,
      campusId: data.campusId,
      unitId: data.unitId,
      familyId: data.familyId,
      dcgGroupId: data.dcgGroupId,
      startsAt: data.startsAt,
      endsAt: data.endsAt,
      isRecurring: data.isRecurring ?? false,
      recurrenceRule: data.recurrenceRule,
      capacity: data.capacity,
      requiresRegistration: data.requiresRegistration ?? false,
      visibility: data.visibility ?? "MEMBERS",
      createdById: actor.id,
      venues: { create: (data.venues ?? []).map((name) => ({ name })) },
    },
  });
  await recordAudit({ actorId: actor.id, action: "program.create", entityType: "Program", entityId: program.id });
  return { ok: true as const, programId: program.id };
}

export async function approveProgram(actor: Actor, programId: string, approve: boolean) {
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) return { ok: false as const, reason: "NOT_FOUND" };
  const scopeArg =
    program.scope === "CAMPUS" ? { campusId: program.campusId }
    : program.scope === "UNIT" ? { unitId: program.unitId }
    : program.scope === "FAMILY" ? { familyId: program.familyId }
    : program.scope === "DCG" ? { dcgGroupId: program.dcgGroupId }
    : {};
  if (!can(actor, "programs:approve" as never, scopeArg)) return { ok: false as const, reason: "FORBIDDEN" };

  await prisma.program.update({
    where: { id: programId },
    data: { approvedById: actor.id, approvedAt: new Date(), status: approve ? "SCHEDULED" : "CANCELLED" },
  });
  await recordAudit({
    actorId: actor.id, action: "program.approve", entityType: "Program", entityId: programId,
    after: { approved: approve },
  });
  return { ok: true as const };
}

export async function cancelOrPostpone(actor: Actor, programId: string, status: "CANCELLED" | "POSTPONED") {
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) return { ok: false as const, reason: "NOT_FOUND" };
  if (!can(actor, "programs:manage" as never, {})) return { ok: false as const, reason: "FORBIDDEN" };
  await prisma.program.update({ where: { id: programId }, data: { status } });
  await recordAudit({ actorId: actor.id, action: `program.${status.toLowerCase()}`, entityType: "Program", entityId: programId });
  return { ok: true as const };
}

export async function registerForProgram(actor: Actor, programId: string) {
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program || !program.requiresRegistration) return { ok: false as const, reason: "REGISTRATION_NOT_OPEN" };
  if (program.capacity != null) {
    const count = await prisma.programRegistration.count({ where: { programId } });
    if (count >= program.capacity) return { ok: false as const, reason: "CAPACITY_REACHED" };
  }
  await prisma.programRegistration.upsert({
    where: { programId_userId: { programId, userId: actor.id } },
    update: {},
    create: { programId, userId: actor.id },
  });
  return { ok: true as const };
}
