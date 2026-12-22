import { prisma } from "@/lib/db/client";
import { can, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { DESIGNATION } from "@/lib/rbac/designations";
import type { RoleKey } from "@/lib/rbac/permissions";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/services/notification.service";
import { assignTag, endTag } from "@/modules/tags/designation.service";
import {
  positionPolicyReason,
  assertPositionAssignmentAllowed,
  endExecutiveAssignmentForSource,
  recordExecutiveAssignment,
} from "@/modules/positions/position-assignments.service";
import { EXECUTIVE_CATEGORY } from "@/modules/positions/position.types";

const UNIT_ROLE: RoleKey = "UNIT_ANNOUNCEMENTS_EXECUTIVE";
const FAMILY_ROLE: RoleKey = "FAMILY_ANNOUNCEMENTS_EXECUTIVE";
const ROLE_NAMES: Record<string, string> = {
  [UNIT_ROLE]: "Unit Announcement Executive",
  [FAMILY_ROLE]: "Family Announcement Executive",
};

type Failure = { ok: false; reason: string };
type Success = { ok: true };

async function ensureRole(roleKey: RoleKey): Promise<string> {
  const permission = await prisma.permission.upsert({
    where: { key: "announcements:manage" },
    update: {},
    create: { key: "announcements:manage" },
  });
  const name = ROLE_NAMES[roleKey] ?? roleKey;
  const role = await prisma.role.upsert({
    where: { key: roleKey },
    update: { name, isSystem: true },
    create: { key: roleKey, name, isSystem: true },
  });
  await prisma.rolePermission.upsert({
    where: { roleId_permissionId: { roleId: role.id, permissionId: permission.id } },
    update: {},
    create: { roleId: role.id, permissionId: permission.id },
  });
  return role.id;
}

async function ensureTag(key: string, name: string): Promise<void> {
  await prisma.tag.upsert({
    where: { key },
    update: { name },
    create: { key, name, kind: "CUSTOM" },
  });
}

function canManageUnit(actor: Actor, unit: { id: string; campusId: string }): boolean {
  return can(actor, "units:manage", { unitId: unit.id }) || can(actor, "units:manage", { campusId: unit.campusId });
}

function canManageFamily(actor: Actor, family: { id: string; campusId: string }): boolean {
  return can(actor, "families:manage", { familyId: family.id }) || can(actor, "families:manage", { campusId: family.campusId });
}

export async function appointUnitAnnouncementExco(
  actor: Actor,
  input: { unitId: string; userId: string; reason?: string },
): Promise<Success | Failure> {
  const unit = await prisma.unit.findUnique({ where: { id: input.unitId } });
  if (!unit || !unit.isActive) return { ok: false, reason: "UNIT_NOT_FOUND" };
  if (!canManageUnit(actor, unit)) return { ok: false, reason: "FORBIDDEN" };

  const membership = await prisma.unitMembership.findUnique({
    where: { unitId_userId: { unitId: unit.id, userId: input.userId } },
  });
  if (!membership || membership.status !== "ACTIVE") return { ok: false, reason: "NOT_MEMBER" };
  if (membership.role === "HEAD") return { ok: false, reason: "ALREADY_HEAD" };

  const existing = await prisma.roleAssignment.findFirst({
    where: {
      userId: input.userId,
      unitId: unit.id,
      role: { key: UNIT_ROLE },
      effectiveFrom: { lte: new Date() },
      OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }],
    },
  });
  if (existing) return { ok: false, reason: "ALREADY_APPOINTED" };

  const [roleId] = await Promise.all([
    ensureRole(UNIT_ROLE),
    ensureTag(DESIGNATION.UNIT_EXECUTIVE, "Unit Exco"),
  ]);
  const promotesToUnitPosition = membership.role === "MEMBER";
  const candidate = {
    category: EXECUTIVE_CATEGORY.UNIT_EXCO,
    title: "Announcement Executive",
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
      if (promotesToUnitPosition) {
        await assertPositionAssignmentAllowed({
          db: tx,
          userId: input.userId,
          proposed: candidate,
          member: { campusId: unit.campusId },
          ignoreSource: { sourceType: "UNIT_MEMBERSHIP", sourceId: membership.id },
        });
      }
      await tx.roleAssignment.create({
        data: {
          userId: input.userId,
          roleId,
          scopeType: "UNIT",
          campusId: unit.campusId,
          unitId: unit.id,
          grantedById: actorUserId(actor),
        },
      });
      await tx.unitMembership.update({
        where: { id: membership.id },
        data: {
          role: promotesToUnitPosition ? "EXECUTIVE" : membership.role,
          positionCategory: promotesToUnitPosition ? EXECUTIVE_CATEGORY.UNIT_EXCO : membership.positionCategory,
        },
      });
      if (promotesToUnitPosition) {
        await recordExecutiveAssignment(tx, {
          userId: input.userId,
          candidate,
          positionKey: `UNIT_EXCO:${unit.id}`,
          assignedById: actorUserId(actor),
          reason: input.reason ?? "Announcement executive appointment",
          sourceType: "UNIT_MEMBERSHIP",
          sourceId: membership.id,
        });
      }
    });
  } catch (error) {
    const policyReason = positionPolicyReason(error);
    if (policyReason) return { ok: false, reason: policyReason };
    throw error;
  }
  await assignTag({
    userId: input.userId,
    key: DESIGNATION.UNIT_EXECUTIVE,
    scope: { campusId: unit.campusId, unitId: unit.id },
    assignedById: actorUserId(actor),
  });
  await notify({
    userId: input.userId,
    title: "Unit announcement executive",
    body: `You can now create, update and delete announcements for ${unit.name}. This access is limited to announcements.`,
    category: "MEMBERSHIP",
    context: "ADMIN",
    scope: { type: "UNIT", id: unit.id, campusId: unit.campusId },
    link: "/admin/announcements",
    email: true,
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "unit.announcement_exco.appoint",
    entityType: "UnitMembership",
    entityId: membership.id,
    after: { unitId: unit.id, userId: input.userId, roleKey: UNIT_ROLE },
    reason: input.reason ?? "Announcement executive appointment",
  });
  return { ok: true };
}

export async function appointFamilyAnnouncementExco(
  actor: Actor,
  input: { familyId: string; userId: string; reason?: string },
): Promise<Success | Failure> {
  const family = await prisma.campusFamily.findUnique({ where: { id: input.familyId } });
  if (!family || !family.isActive) return { ok: false, reason: "FAMILY_NOT_FOUND" };
  if (!canManageFamily(actor, family)) return { ok: false, reason: "FORBIDDEN" };

  const membership = await prisma.familyMembership.findUnique({
    where: { familyId_userId: { familyId: family.id, userId: input.userId } },
  });
  if (!membership || membership.status !== "ACTIVE") return { ok: false, reason: "NOT_MEMBER" };
  if (membership.role === "HEAD") return { ok: false, reason: "ALREADY_HEAD" };

  const existing = await prisma.roleAssignment.findFirst({
    where: {
      userId: input.userId,
      familyId: family.id,
      role: { key: FAMILY_ROLE },
      effectiveFrom: { lte: new Date() },
      OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }],
    },
  });
  if (existing) return { ok: false, reason: "ALREADY_APPOINTED" };

  const [roleId] = await Promise.all([
    ensureRole(FAMILY_ROLE),
    ensureTag(DESIGNATION.FAMILY_EXECUTIVE, "Family Exco"),
  ]);
  const promotesToForumPosition = membership.role === "MEMBER";
  const candidate = {
    category: EXECUTIVE_CATEGORY.FORUM_EXCO,
    title: "Announcement Executive",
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
      if (promotesToForumPosition) {
        await assertPositionAssignmentAllowed({
          db: tx,
          userId: input.userId,
          proposed: candidate,
          member: { campusId: family.campusId },
          ignoreSource: { sourceType: "FAMILY_MEMBERSHIP", sourceId: membership.id },
        });
      }
      await tx.roleAssignment.create({
        data: {
          userId: input.userId,
          roleId,
          scopeType: "FAMILY",
          campusId: family.campusId,
          familyId: family.id,
          grantedById: actorUserId(actor),
        },
      });
      await tx.familyMembership.update({
        where: { id: membership.id },
        data: {
          role: promotesToForumPosition ? "EXECUTIVE" : membership.role,
          positionCategory: promotesToForumPosition ? EXECUTIVE_CATEGORY.FORUM_EXCO : membership.positionCategory,
        },
      });
      if (promotesToForumPosition) {
        await recordExecutiveAssignment(tx, {
          userId: input.userId,
          candidate,
          positionKey: `FAMILY_EXCO:${family.id}`,
          assignedById: actorUserId(actor),
          reason: input.reason ?? "Announcement executive appointment",
          sourceType: "FAMILY_MEMBERSHIP",
          sourceId: membership.id,
        });
      }
    });
  } catch (error) {
    const policyReason = positionPolicyReason(error);
    if (policyReason) return { ok: false, reason: policyReason };
    throw error;
  }
  await assignTag({
    userId: input.userId,
    key: DESIGNATION.FAMILY_EXECUTIVE,
    scope: { campusId: family.campusId, familyId: family.id },
    assignedById: actorUserId(actor),
  });
  await notify({
    userId: input.userId,
    title: "Family announcement executive",
    body: "You can now create, update and delete announcements for your family. This access is limited to announcements.",
    category: "MEMBERSHIP",
    context: "ADMIN",
    scope: { type: "FAMILY", id: family.id, campusId: family.campusId },
    link: "/admin/announcements",
    email: true,
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "family.announcement_exco.appoint",
    entityType: "FamilyMembership",
    entityId: membership.id,
    after: { familyId: family.id, userId: input.userId, roleKey: FAMILY_ROLE },
    reason: input.reason ?? "Announcement executive appointment",
  });
  return { ok: true };
}

export async function revokeAnnouncementExco(
  actor: Actor,
  input: { assignmentId: string; reason: string },
): Promise<Success | Failure> {
  const assignment = await prisma.roleAssignment.findUnique({
    where: { id: input.assignmentId },
    include: {
      role: true,
      unit: { select: { id: true, campusId: true, name: true } },
      family: { select: { id: true, campusId: true, identity: { select: { name: true } } } },
    },
  });
  if (!assignment) return { ok: false, reason: "NOT_FOUND" };
  if (assignment.role.key !== UNIT_ROLE && assignment.role.key !== FAMILY_ROLE) {
    return { ok: false, reason: "INVALID_ROLE" };
  }
  if (assignment.role.key === UNIT_ROLE) {
    if (!assignment.unit || !canManageUnit(actor, assignment.unit)) return { ok: false, reason: "FORBIDDEN" };
  } else if (!assignment.family || !canManageFamily(actor, assignment.family)) {
    return { ok: false, reason: "FORBIDDEN" };
  }
  if (assignment.effectiveUntil && assignment.effectiveUntil <= new Date()) {
    return { ok: false, reason: "ALREADY_INACTIVE" };
  }

  const now = new Date();
  await prisma.$transaction(async (tx) => {
    await tx.roleAssignment.update({ where: { id: assignment.id }, data: { effectiveUntil: now } });
    if (assignment.unitId) {
      const announcementOnly = await tx.unitMembership.findFirst({
        where: { unitId: assignment.unitId, userId: assignment.userId, role: "EXECUTIVE", positionTitle: null },
        select: { id: true },
      });
      await tx.unitMembership.updateMany({
        where: { unitId: assignment.unitId, userId: assignment.userId, role: "EXECUTIVE", positionTitle: null },
        data: { role: "MEMBER", positionCategory: null },
      });
      if (announcementOnly) {
        await endExecutiveAssignmentForSource(tx, "UNIT_MEMBERSHIP", announcementOnly.id);
      }
    }
    if (assignment.familyId) {
      const announcementOnly = await tx.familyMembership.findFirst({
        where: { familyId: assignment.familyId, userId: assignment.userId, role: "EXECUTIVE", positionTitle: null },
        select: { id: true },
      });
      await tx.familyMembership.updateMany({
        where: { familyId: assignment.familyId, userId: assignment.userId, role: "EXECUTIVE", positionTitle: null },
        data: { role: "MEMBER", positionCategory: null },
      });
      if (announcementOnly) {
        await endExecutiveAssignmentForSource(tx, "FAMILY_MEMBERSHIP", announcementOnly.id);
      }
    }
  });
  if (assignment.unitId) {
    const generalExecutive = await prisma.unitMembership.findFirst({
      where: { unitId: assignment.unitId, userId: assignment.userId, role: "EXECUTIVE", positionTitle: { not: null } },
      select: { id: true },
    });
    if (!generalExecutive) {
      await endTag({
        userId: assignment.userId,
        key: DESIGNATION.UNIT_EXECUTIVE,
        scope: { campusId: assignment.unit!.campusId, unitId: assignment.unitId },
      });
    }
  }
  if (assignment.familyId) {
    const generalExecutive = await prisma.familyMembership.findFirst({
      where: { familyId: assignment.familyId, userId: assignment.userId, role: "EXECUTIVE", positionTitle: { not: null } },
      select: { id: true },
    });
    if (!generalExecutive) {
      await endTag({
        userId: assignment.userId,
        key: DESIGNATION.FAMILY_EXECUTIVE,
        scope: { campusId: assignment.family!.campusId, familyId: assignment.familyId },
      });
    }
  }
  await notify({
    userId: assignment.userId,
    title: "Announcement executive access removed",
    body: input.reason || "Your announcement executive appointment has ended.",
    category: "MEMBERSHIP",
    context: "ADMIN",
    scope: assignment.unitId
      ? { type: "UNIT", id: assignment.unitId, campusId: assignment.unit?.campusId }
      : { type: "FAMILY", id: assignment.familyId, campusId: assignment.family?.campusId },
    link: "/dashboard",
    email: true,
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "announcement_exco.revoke",
    entityType: "RoleAssignment",
    entityId: assignment.id,
    before: { roleKey: assignment.role.key, unitId: assignment.unitId, familyId: assignment.familyId },
    after: { effectiveUntil: now },
    reason: input.reason,
  });
  return { ok: true };
}

/**
 * Ends any announcement-only executive access when a member leaves, is removed
 * from, or is reassigned away from a unit/family. The membership audit remains
 * the primary record; this helper only removes the derived access.
 */
export async function revokeAnnouncementExcoForScope(params: {
  actor: Actor;
  userId: string;
  unitId?: string;
  familyId?: string;
  reason: string;
}): Promise<void> {
  const roleKey = params.unitId ? UNIT_ROLE : FAMILY_ROLE;
  const role = await prisma.role.findUnique({ where: { key: roleKey } });
  if (!role) return;
  const now = new Date();
  const where = {
    userId: params.userId,
    roleId: role.id,
    ...(params.unitId ? { unitId: params.unitId } : { familyId: params.familyId }),
    effectiveUntil: null,
  };
  const active = await prisma.roleAssignment.findMany({ where, select: { id: true } });
  if (active.length === 0) return;

  await prisma.$transaction(async (tx) => {
    await tx.roleAssignment.updateMany({ where, data: { effectiveUntil: now } });
    if (params.unitId) {
      const announcementOnly = await tx.unitMembership.findFirst({
        where: { unitId: params.unitId, userId: params.userId, role: "EXECUTIVE", positionTitle: null },
        select: { id: true },
      });
      await tx.unitMembership.updateMany({
        where: { unitId: params.unitId, userId: params.userId, role: "EXECUTIVE", positionTitle: null },
        data: { role: "MEMBER", positionCategory: null },
      });
      if (announcementOnly) {
        await endExecutiveAssignmentForSource(tx, "UNIT_MEMBERSHIP", announcementOnly.id);
      }
    }
    if (params.familyId) {
      const announcementOnly = await tx.familyMembership.findFirst({
        where: { familyId: params.familyId, userId: params.userId, role: "EXECUTIVE", positionTitle: null },
        select: { id: true },
      });
      await tx.familyMembership.updateMany({
        where: { familyId: params.familyId, userId: params.userId, role: "EXECUTIVE", positionTitle: null },
        data: { role: "MEMBER", positionCategory: null },
      });
      if (announcementOnly) {
        await endExecutiveAssignmentForSource(tx, "FAMILY_MEMBERSHIP", announcementOnly.id);
      }
    }
  });

  const scope = params.unitId
    ? await prisma.unit.findUnique({ where: { id: params.unitId }, select: { campusId: true } })
    : await prisma.campusFamily.findUnique({ where: { id: params.familyId }, select: { campusId: true } });
  if (!scope) return;
  const generalExecutive = params.unitId
    ? await prisma.unitMembership.findFirst({
        where: { unitId: params.unitId, userId: params.userId, role: "EXECUTIVE", positionTitle: { not: null } },
        select: { id: true },
      })
    : await prisma.familyMembership.findFirst({
        where: { familyId: params.familyId, userId: params.userId, role: "EXECUTIVE", positionTitle: { not: null } },
        select: { id: true },
      });
  if (!generalExecutive) {
    await endTag({
      userId: params.userId,
      key: params.unitId ? DESIGNATION.UNIT_EXECUTIVE : DESIGNATION.FAMILY_EXECUTIVE,
      scope: params.unitId
        ? { campusId: scope.campusId, unitId: params.unitId }
        : { campusId: scope.campusId, familyId: params.familyId },
    });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "announcement_exco.revoke",
    entityType: "User",
    entityId: params.userId,
    before: { roleKey, assignmentIds: active.map((assignment) => assignment.id) },
    after: { effectiveUntil: now },
    reason: params.reason,
  });
}
