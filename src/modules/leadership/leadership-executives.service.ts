import { prisma } from "@/lib/db/client";
import { can, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/services/notification.service";
import {
  removeFamilyExecutiveTag,
  removeUnitExecutiveTag,
  syncFamilyExecutiveTag,
  syncUnitExecutiveTag,
} from "@/modules/tags/designation.service";
import {
  positionPolicyReason,
  assertPositionAssignmentAllowed,
  endExecutiveAssignmentForSource,
  recordExecutiveAssignment,
} from "@/modules/positions/position-assignments.service";
import { EXECUTIVE_CATEGORY } from "@/modules/positions/position.types";

type Failure = { ok: false; reason: string };
type Success = { ok: true };
type Db = typeof prisma;

function canManageUnit(actor: Actor, unit: { id: string; campusId: string }): boolean {
  return (
    can(actor, "units:manage", { unitId: unit.id }) ||
    can(actor, "units:manage", { campusId: unit.campusId }) ||
    can(actor, "system:manage", {})
  );
}

function canManageFamily(actor: Actor, family: { id: string; campusId: string }): boolean {
  return (
    can(actor, "families:manage", { familyId: family.id }) ||
    can(actor, "families:manage", { campusId: family.campusId }) ||
    can(actor, "system:manage", {})
  );
}

async function titleIsTaken(
  db: Db,
  kind: "unit" | "family",
  scopeId: string,
  title: string,
  userId: string,
): Promise<boolean> {
  if (kind === "unit") {
    const row = await db.unitMembership.findFirst({
      where: {
        unitId: scopeId,
        role: "EXECUTIVE",
        status: "ACTIVE",
        positionTitle: { equals: title, mode: "insensitive" },
        userId: { not: userId },
      },
      select: { id: true },
    });
    return Boolean(row);
  }
  const row = await db.familyMembership.findFirst({
    where: {
      familyId: scopeId,
      role: "EXECUTIVE",
      status: "ACTIVE",
      positionTitle: { equals: title, mode: "insensitive" },
      userId: { not: userId },
    },
    select: { id: true },
  });
  return Boolean(row);
}

export async function assignUnitExecutive(params: {
  actor: Actor;
  unitId: string;
  userId: string;
  positionTitle: string;
  reason?: string;
}): Promise<Success | Failure> {
  const unit = await prisma.unit.findUnique({ where: { id: params.unitId } });
  if (!unit || !unit.isActive) return { ok: false, reason: "UNIT_NOT_FOUND" };
  if (!canManageUnit(params.actor, unit)) return { ok: false, reason: "FORBIDDEN" };
  const title = params.positionTitle.trim();
  if (!title) return { ok: false, reason: "POSITION_TITLE_REQUIRED" };

  const membership = await prisma.unitMembership.findUnique({
    where: { unitId_userId: { unitId: unit.id, userId: params.userId } },
    include: { user: { select: { name: true, campusId: true, status: true } } },
  });
  if (!membership || membership.status !== "ACTIVE") return { ok: false, reason: "NOT_MEMBER" };
  if (membership.user.campusId !== unit.campusId) return { ok: false, reason: "CAMPUS_MISMATCH" };
  if (membership.role === "HEAD") return { ok: false, reason: "ALREADY_HEAD" };
  if (await titleIsTaken(prisma, "unit", unit.id, title, params.userId)) {
    return { ok: false, reason: "POSITION_OCCUPIED" };
  }

  const candidate = {
    category: EXECUTIVE_CATEGORY.UNIT_EXCO,
    title,
    campusId: unit.campusId,
    unitId: unit.id,
    familyId: null,
    countsAsMainHouse: false,
    isUnitHead: false,
    isUnitExco: true,
    isForumHead: false,
    isForumExco: false,
    isAssistantCord: false,
    genderEligibility: null,
    sourceType: "UNIT_MEMBERSHIP",
    sourceId: membership.id,
  };

  try {
    await prisma.$transaction(async (tx) => {
      await assertPositionAssignmentAllowed({
        db: tx,
        userId: params.userId,
        proposed: candidate,
        member: membership.user,
        ignoreSource: { sourceType: "UNIT_MEMBERSHIP", sourceId: membership.id },
      });
      await tx.unitMembership.update({
        where: { id: membership.id },
        data: { role: "EXECUTIVE", positionTitle: title, positionCategory: EXECUTIVE_CATEGORY.UNIT_EXCO },
      });
      await recordExecutiveAssignment(tx, {
        userId: params.userId,
        candidate,
        positionKey: `UNIT_EXCO:${unit.id}`,
        assignedById: actorUserId(params.actor),
        reason: params.reason,
        sourceType: "UNIT_MEMBERSHIP",
        sourceId: membership.id,
      });
    });
  } catch (error) {
    const policyReason = positionPolicyReason(error);
    if (policyReason) return { ok: false, reason: policyReason };
    if ((error as { code?: string }).code === "P2002") return { ok: false, reason: "POSITION_OCCUPIED" };
    throw error;
  }
  await syncUnitExecutiveTag({
    userId: params.userId,
    unitId: unit.id,
    campusId: unit.campusId,
    assignedById: actorUserId(params.actor),
  });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "unit.executive.assign",
    entityType: "UnitMembership",
    entityId: membership.id,
    after: { unitId: unit.id, userId: params.userId, positionTitle: title },
    reason: params.reason ?? "Unit executive appointment",
  });
  await notify({
    userId: params.userId,
    title: "Unit executive appointment",
    body: `You are now ${title} in ${unit.name}. This position is a designation and does not grant administrative access.`,
    category: "MEMBERSHIP",
    link: "/units",
    email: true,
  }).catch(() => undefined);
  return { ok: true };
}

export async function removeUnitExecutive(params: {
  actor: Actor;
  unitId: string;
  userId: string;
  reason: string;
}): Promise<Success | Failure> {
  const unit = await prisma.unit.findUnique({ where: { id: params.unitId } });
  if (!unit) return { ok: false, reason: "UNIT_NOT_FOUND" };
  if (!canManageUnit(params.actor, unit)) return { ok: false, reason: "FORBIDDEN" };
  const membership = await prisma.unitMembership.findUnique({
    where: { unitId_userId: { unitId: unit.id, userId: params.userId } },
  });
  if (!membership || membership.status !== "ACTIVE") return { ok: false, reason: "NOT_MEMBER" };
  if (membership.role !== "EXECUTIVE") return { ok: false, reason: "NOT_EXECUTIVE" };

  const announcementRole = await prisma.role.findUnique({ where: { key: "UNIT_ANNOUNCEMENTS_EXECUTIVE" } });
  const announcement = announcementRole
    ? await prisma.roleAssignment.findFirst({
        where: { userId: params.userId, unitId: unit.id, roleId: announcementRole.id, effectiveUntil: null },
      })
    : null;
  const keepExecutive = Boolean(announcement);

  await prisma.$transaction(async (tx) => {
    await tx.unitMembership.update({
      where: { id: membership.id },
      data: {
        role: keepExecutive ? "EXECUTIVE" : "MEMBER",
        positionTitle: null,
        positionCategory: keepExecutive ? EXECUTIVE_CATEGORY.UNIT_EXCO : null,
      },
    });
    await endExecutiveAssignmentForSource(tx, "UNIT_MEMBERSHIP", membership.id);
  });
  if (!keepExecutive) {
    await removeUnitExecutiveTag({ userId: params.userId, unitId: unit.id, campusId: unit.campusId });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "unit.executive.remove",
    entityType: "UnitMembership",
    entityId: membership.id,
    before: { positionTitle: membership.positionTitle },
    reason: params.reason,
  });
  return { ok: true };
}

export async function assignFamilyExecutive(params: {
  actor: Actor;
  familyId: string;
  userId: string;
  positionTitle: string;
  reason?: string;
}): Promise<Success | Failure> {
  const family = await prisma.campusFamily.findUnique({
    where: { id: params.familyId },
    include: { identity: true },
  });
  if (!family || !family.isActive) return { ok: false, reason: "FAMILY_NOT_FOUND" };
  if (!canManageFamily(params.actor, family)) return { ok: false, reason: "FORBIDDEN" };
  const title = params.positionTitle.trim();
  if (!title) return { ok: false, reason: "POSITION_TITLE_REQUIRED" };

  const membership = await prisma.familyMembership.findUnique({
    where: { familyId_userId: { familyId: family.id, userId: params.userId } },
    include: { user: { select: { name: true, campusId: true, status: true } } },
  });
  if (!membership || membership.status !== "ACTIVE") return { ok: false, reason: "NOT_MEMBER" };
  if (membership.user.campusId !== family.campusId) return { ok: false, reason: "CAMPUS_MISMATCH" };
  if (membership.role === "HEAD") return { ok: false, reason: "ALREADY_HEAD" };
  if (await titleIsTaken(prisma, "family", family.id, title, params.userId)) {
    return { ok: false, reason: "POSITION_OCCUPIED" };
  }

  const candidate = {
    category: EXECUTIVE_CATEGORY.FORUM_EXCO,
    title,
    campusId: family.campusId,
    unitId: null,
    familyId: family.id,
    countsAsMainHouse: false,
    isUnitHead: false,
    isUnitExco: false,
    isForumHead: false,
    isForumExco: true,
    isAssistantCord: false,
    genderEligibility: null,
    sourceType: "FAMILY_MEMBERSHIP",
    sourceId: membership.id,
  };

  try {
    await prisma.$transaction(async (tx) => {
      await assertPositionAssignmentAllowed({
        db: tx,
        userId: params.userId,
        proposed: candidate,
        member: membership.user,
        ignoreSource: { sourceType: "FAMILY_MEMBERSHIP", sourceId: membership.id },
      });
      await tx.familyMembership.update({
        where: { id: membership.id },
        data: { role: "EXECUTIVE", positionTitle: title, positionCategory: EXECUTIVE_CATEGORY.FORUM_EXCO },
      });
      await recordExecutiveAssignment(tx, {
        userId: params.userId,
        candidate,
        positionKey: `FAMILY_EXCO:${family.id}`,
        assignedById: actorUserId(params.actor),
        reason: params.reason,
        sourceType: "FAMILY_MEMBERSHIP",
        sourceId: membership.id,
      });
    });
  } catch (error) {
    const policyReason = positionPolicyReason(error);
    if (policyReason) return { ok: false, reason: policyReason };
    if ((error as { code?: string }).code === "P2002") return { ok: false, reason: "POSITION_OCCUPIED" };
    throw error;
  }
  await syncFamilyExecutiveTag({
    userId: params.userId,
    familyId: family.id,
    campusId: family.campusId,
    assignedById: actorUserId(params.actor),
  });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "family.executive.assign",
    entityType: "FamilyMembership",
    entityId: membership.id,
    after: { familyId: family.id, userId: params.userId, positionTitle: title },
    reason: params.reason ?? "Family executive appointment",
  });
  await notify({
    userId: params.userId,
    title: "Family executive appointment",
    body: `You are now ${title} in ${family.identity.name}. This position is a designation and does not grant administrative access.`,
    category: "MEMBERSHIP",
    link: "/families",
    email: true,
  }).catch(() => undefined);
  return { ok: true };
}

export async function removeFamilyExecutive(params: {
  actor: Actor;
  familyId: string;
  userId: string;
  reason: string;
}): Promise<Success | Failure> {
  const family = await prisma.campusFamily.findUnique({ where: { id: params.familyId } });
  if (!family) return { ok: false, reason: "FAMILY_NOT_FOUND" };
  if (!canManageFamily(params.actor, family)) return { ok: false, reason: "FORBIDDEN" };
  const membership = await prisma.familyMembership.findUnique({
    where: { familyId_userId: { familyId: family.id, userId: params.userId } },
  });
  if (!membership || membership.status !== "ACTIVE") return { ok: false, reason: "NOT_MEMBER" };
  if (membership.role !== "EXECUTIVE") return { ok: false, reason: "NOT_EXECUTIVE" };

  const announcementRole = await prisma.role.findUnique({ where: { key: "FAMILY_ANNOUNCEMENTS_EXECUTIVE" } });
  const announcement = announcementRole
    ? await prisma.roleAssignment.findFirst({
        where: { userId: params.userId, familyId: family.id, roleId: announcementRole.id, effectiveUntil: null },
      })
    : null;
  const keepExecutive = Boolean(announcement);

  await prisma.$transaction(async (tx) => {
    await tx.familyMembership.update({
      where: { id: membership.id },
      data: {
        role: keepExecutive ? "EXECUTIVE" : "MEMBER",
        positionTitle: null,
        positionCategory: keepExecutive ? EXECUTIVE_CATEGORY.FORUM_EXCO : null,
      },
    });
    await endExecutiveAssignmentForSource(tx, "FAMILY_MEMBERSHIP", membership.id);
  });
  if (!keepExecutive) {
    await removeFamilyExecutiveTag({ userId: params.userId, familyId: family.id, campusId: family.campusId });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "family.executive.remove",
    entityType: "FamilyMembership",
    entityId: membership.id,
    before: { positionTitle: membership.positionTitle },
    reason: params.reason,
  });
  return { ok: true };
}
