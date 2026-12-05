import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/notification.service";
import { can } from "@/lib/rbac/authorize";
import type { Actor } from "@/lib/rbac/authorize";
import { canTransitionApplication } from "./membership.rules";

/**
 * Unit & family application decisions. Authority is scoped:
 * unit head/delegated officer for units (scope UNIT), family head for the
 * campus-specific family (scope FAMILY). Decision + actor are audited.
 */
export async function decideUnitApplication(params: {
  actor: Actor; applicationId: string; decision: "APPROVED" | "REJECTED" | "WITHDRAWN"; reason?: string;
}) {
  const app = await prisma.unitMembershipApplication.findUnique({ where: { id: params.applicationId } });
  if (!app) return { ok: false as const, reason: "NOT_FOUND" };

  const isWithdraw = params.decision === "WITHDRAWN" && app.userId === params.actor.id;
  if (!isWithdraw) {
    const authorized =
      can(params.actor, "units:membership.decide", { unitId: app.unitId }) ||
      can(params.actor, "units:membership.decide", {});
    if (!authorized) return { ok: false as const, reason: "FORBIDDEN" };
  }

  if (!canTransitionApplication(app.status as "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN", params.decision)) {
    return { ok: false as const, reason: "INVALID_TRANSITION" };
  }

  await prisma.unitMembershipApplication.update({
    where: { id: app.id },
    data: { status: params.decision, decisionReason: params.reason, decidedById: params.actor.id, decidedAt: new Date() },
  });
  if (params.decision === "APPROVED") {
    await prisma.unitMembership.upsert({
      where: { unitId_userId: { unitId: app.unitId, userId: app.userId } },
      update: { status: "ACTIVE" },
      create: { unitId: app.unitId, userId: app.userId, status: "ACTIVE" },
    });
  }
  await recordAudit({
    actorId: params.actor.id, action: "membership.unit.decide", entityType: "UnitMembershipApplication",
    entityId: app.id, before: { status: app.status }, after: { status: params.decision }, reason: params.reason,
  });
  await notify({
    userId: app.userId, title: `Unit application ${params.decision.toLowerCase()}`,
    body: params.reason ?? "", category: "MEMBERSHIP", email: true,
  });
  return { ok: true as const };
}

export async function decideFamilyApplication(params: {
  actor: Actor; applicationId: string; decision: "APPROVED" | "REJECTED" | "WITHDRAWN"; reason?: string;
}) {
  const app = await prisma.familyMembershipApplication.findUnique({ where: { id: params.applicationId } });
  if (!app) return { ok: false as const, reason: "NOT_FOUND" };

  const isWithdraw = params.decision === "WITHDRAWN" && app.userId === params.actor.id;
  if (!isWithdraw) {
    const authorized =
      can(params.actor, "families:membership.decide", { familyId: app.familyId }) ||
      can(params.actor, "families:membership.decide", {});
    if (!authorized) return { ok: false as const, reason: "FORBIDDEN" };
  }

  if (!canTransitionApplication(app.status as "PENDING" | "APPROVED" | "REJECTED" | "WITHDRAWN", params.decision)) {
    return { ok: false as const, reason: "INVALID_TRANSITION" };
  }

  await prisma.familyMembershipApplication.update({
    where: { id: app.id },
    data: { status: params.decision, decisionReason: params.reason, decidedById: params.actor.id, decidedAt: new Date() },
  });
  if (params.decision === "APPROVED") {
    await prisma.familyMembership.upsert({
      where: { familyId_userId: { familyId: app.familyId, userId: app.userId } },
      update: { status: "ACTIVE" },
      create: { familyId: app.familyId, userId: app.userId, status: "ACTIVE" },
    });
  }
  await recordAudit({
    actorId: params.actor.id, action: "membership.family.decide", entityType: "FamilyMembershipApplication",
    entityId: app.id, before: { status: app.status }, after: { status: params.decision }, reason: params.reason,
  });
  await notify({
    userId: app.userId, title: `Family application ${params.decision.toLowerCase()}`,
    body: params.reason ?? "", category: "MEMBERSHIP", email: true,
  });
  return { ok: true as const };
}

/** Suspension/removal by authorized admins with audit trail (spec 5.2/5.5). */
export async function setMembershipStatus(params: {
  actor: Actor; kind: "unit" | "family"; membershipId: string;
  status: "SUSPENDED" | "REMOVED" | "ACTIVE"; reason: string;
}) {
  const permission = params.kind === "unit" ? "units:manage" : "families:manage";
  const membership =
    params.kind === "unit"
      ? await prisma.unitMembership.findUnique({ where: { id: params.membershipId } })
      : await prisma.familyMembership.findUnique({ where: { id: params.membershipId } });
  if (!membership) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = params.kind === "unit"
    ? { unitId: (membership as { unitId: string }).unitId }
    : { familyId: (membership as { familyId: string }).familyId };
  if (!can(params.actor, permission as never, scope)) return { ok: false as const, reason: "FORBIDDEN" };

  const statusData = {
    status: params.status,
    suspendedAt: params.status === "ACTIVE" ? null : new Date(),
    suspendedById: params.status === "ACTIVE" ? null : params.actor.id,
  };
  if (params.kind === "unit") {
    await prisma.unitMembership.update({ where: { id: membership.id }, data: statusData });
  } else {
    await prisma.familyMembership.update({ where: { id: membership.id }, data: statusData });
  }
  await recordAudit({
    actorId: params.actor.id, action: `membership.${params.kind}.status`,
    entityType: params.kind === "unit" ? "UnitMembership" : "FamilyMembership",
    entityId: membership.id, before: { status: membership.status }, after: { status: params.status }, reason: params.reason,
  });
  return { ok: true as const };
}
