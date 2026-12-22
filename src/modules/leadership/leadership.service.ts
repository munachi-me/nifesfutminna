import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can, canManageAdministrativeAssignments, type Actor } from "@/lib/rbac/authorize";
import { actorAuditLabel, actorUserId } from "@/lib/rbac/actor";
import { designationsForPosition } from "@/lib/rbac/designations";
import { assignTag, endTag, removePositionTags, syncPositionTags } from "@/modules/tags/designation.service";
import { selectPublicPresidentContact, type PublicPresidentContact } from "./leadership.rules";
import type { RoleKey } from "@/lib/rbac/permissions";
import {
  positionPolicyReason,
  assertPositionAssignmentAllowed,
  endExecutiveAssignmentForSource,
  recordExecutiveAssignment,
} from "@/modules/positions/position-assignments.service";
import type { ExecutiveCategory } from "@/modules/positions/position.types";

/** Campus Main House position -> role that carries its approved permissions. */
export const POSITION_ROLE: Record<string, RoleKey> = {
  PRESIDENT: "CAMPUS_PRESIDENT",
  VICE_PRESIDENT: "CAMPUS_VICE_PRESIDENT",
  GENERAL_SECRETARY: "CAMPUS_GENERAL_SECRETARY",
  AGS: "CAMPUS_AGS",
  FINANCIAL_SECRETARY: "CAMPUS_FINANCIAL_SECRETARY",
  TREASURER: "CAMPUS_TREASURER",
  SISTERS_WELFARE_CORD: "CAMPUS_SISTERS_WELFARE_CORD",
  BROTHERS_CORD: "CAMPUS_BROTHERS_CORD",
};

export async function listCampusCouncil(campusId: string, db = prisma) {
  return db.campusLeadershipPosition.findMany({
    where: { campusId, isActive: true },
    include: {
      assignments: {
        where: { effectiveUntil: null },
        include: {
          user: { select: { id: true, name: true, email: true, phone: true, gender: true, academicLevel: true } },
        },
      },
    },
    orderBy: { sortOrder: "asc" },
  });
}

export async function getPublicPresidentContacts(campusIds: string[], db = prisma): Promise<PublicPresidentContact[]> {
  if (campusIds.length === 0) return [];
  const now = new Date();
  const candidates = await db.leadershipAssignment.findMany({
    where: {
      position: { key: "PRESIDENT", campusId: { in: campusIds } },
      effectiveUntil: null,
      effectiveFrom: { lte: now },
      user: { status: "ACTIVE", phone: { not: null } },
    },
    select: {
      effectiveFrom: true,
      effectiveUntil: true,
      position: { select: { key: true, campusId: true } },
      user: { select: { name: true, phone: true, status: true } },
    },
    orderBy: { effectiveFrom: "desc" },
  });

  return campusIds.flatMap((campusId) => {
    const contact = selectPublicPresidentContact(candidates, now, campusId);
    return contact ? [contact] : [];
  });
}

export async function assignCampusPosition(params: {
  actor: Actor;
  campusId: string;
  positionKey: string;
  userId: string;
  notes?: string;
  replace?: boolean;
}) {
  if (!can(params.actor, "leadership:manage", { campusId: params.campusId })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  if (!canManageAdministrativeAssignments(params.actor, params.campusId)) {
    return { ok: false as const, reason: "ASSIGNMENT_FORBIDDEN" };
  }
  const position = await prisma.campusLeadershipPosition.findUnique({
    where: { campusId_key: { campusId: params.campusId, key: params.positionKey } },
  });
  if (!position || !position.isActive) return { ok: false as const, reason: "POSITION_NOT_FOUND" };
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (user.campusId !== params.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };
  if (position.key === "BROTHERS_CORD" && user.gender !== "MALE") return { ok: false as const, reason: "GENDER_MISMATCH" };
  if (position.key === "SISTERS_WELFARE_CORD" && user.gender !== "FEMALE") {
    return { ok: false as const, reason: "GENDER_MISMATCH" };
  }

  const roleKey = POSITION_ROLE[position.key];
  const role = roleKey ? await prisma.role.findUnique({ where: { key: roleKey } }) : null;
  const current = await prisma.leadershipAssignment.findMany({
    where: { positionId: position.id, effectiveUntil: null },
  });
  const replaced = current.filter((assignment) => assignment.userId !== params.userId);
  if (replaced.length > 0 && !params.replace) {
    return { ok: false as const, reason: "POSITION_OCCUPIED" };
  }
  const genderEligibility =
    position.genderEligibility ??
    (position.key === "BROTHERS_CORD" ? "MALE" : position.key === "SISTERS_WELFARE_CORD" ? "FEMALE" : null);
  const candidate = {
    category: position.category as ExecutiveCategory,
    title: position.title,
    campusId: params.campusId,
    unitId: null,
    familyId: null,
    countsAsMainHouse: position.countsAsMainHouse,
    isUnitHead: false,
    isUnitExco: false,
    isForumHead: false,
    isForumExco: false,
    isAssistantCord: false,
    genderEligibility,
    sourceType: "CAMPUS_LEADERSHIP",
    sourceId: null,
  };
  const existingAssignment = current.find((assignment) => assignment.userId === params.userId);
  if (existingAssignment) {
    try {
      await recordExecutiveAssignment(prisma, {
        userId: params.userId,
        candidate,
        positionKey: `CAMPUS:${position.key}`,
        assignedById: actorUserId(params.actor),
        reason: params.notes,
        sourceType: "CAMPUS_LEADERSHIP",
        sourceId: existingAssignment.id,
      });
    } catch (error) {
      const policyReason = positionPolicyReason(error);
      if (policyReason) return { ok: false as const, reason: policyReason };
      throw error;
    }
    await syncPositionTags({
      userId: params.userId,
      campusId: params.campusId,
      positionKey: position.key,
      assignedById: actorUserId(params.actor),
    });
    return { ok: true as const, designations: designationsForPosition(position.key) };
  }

  try {
    await prisma.$transaction(async (tx) => {
      await assertPositionAssignmentAllowed({
        db: tx,
        userId: params.userId,
        proposed: candidate,
        member: user,
      });
      if (replaced.length > 0) {
        await tx.leadershipAssignment.updateMany({
          where: { id: { in: replaced.map((assignment) => assignment.id) } },
          data: { effectiveUntil: new Date() },
        });
        if (role) {
          await tx.roleAssignment.updateMany({
            where: {
              userId: { in: replaced.map((assignment) => assignment.userId) },
              roleId: role.id,
              campusId: params.campusId,
              effectiveUntil: null,
            },
            data: { effectiveUntil: new Date() },
          });
        }
        for (const assignment of replaced) {
          await endExecutiveAssignmentForSource(tx, "CAMPUS_LEADERSHIP", assignment.id);
        }
      }
      const created = await tx.leadershipAssignment.create({
        data: {
          positionId: position.id,
          userId: params.userId,
          appointedById: actorUserId(params.actor),
          notes: params.notes,
        },
      });
      await recordExecutiveAssignment(tx, {
        userId: params.userId,
        candidate,
        positionKey: `CAMPUS:${position.key}`,
        assignedById: actorUserId(params.actor),
        reason: params.notes,
        sourceType: "CAMPUS_LEADERSHIP",
        sourceId: created.id,
      });
      if (role) {
        const existing = await tx.roleAssignment.findFirst({
          where: { userId: params.userId, roleId: role.id, campusId: params.campusId, effectiveUntil: null },
        });
        if (!existing) {
          await tx.roleAssignment.create({
            data: {
              userId: params.userId,
              roleId: role.id,
              scopeType: "CAMPUS",
              campusId: params.campusId,
              grantedById: actorUserId(params.actor),
              genderScope:
                position.key === "BROTHERS_CORD" ? "MALE" : position.key === "SISTERS_WELFARE_CORD" ? "FEMALE" : null,
            },
          });
        }
      }
    });
  } catch (error) {
    const policyReason = positionPolicyReason(error);
    if (policyReason) return { ok: false as const, reason: policyReason };
    if ((error as { code?: string }).code === "P2002") return { ok: false as const, reason: "POSITION_OCCUPIED" };
    throw error;
  }

  for (const assignment of replaced) {
    await removePositionTags({ userId: assignment.userId, campusId: params.campusId, positionKey: position.key });
  }
  await syncPositionTags({
    userId: params.userId,
    campusId: params.campusId,
    positionKey: position.key,
    assignedById: actorUserId(params.actor),
  });

  await recordAudit({
    actorId: actorUserId(params.actor),
    actorType: params.actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(params.actor),
    action: replaced.length > 0 ? "leadership.position.replace" : "leadership.position.assign",
    entityType: "CampusLeadershipPosition",
    entityId: position.id,
    after: { userId: params.userId, position: position.key },
    reason: params.notes,
  });
  return { ok: true as const, designations: designationsForPosition(position.key) };
}

export async function removeCampusPosition(params: { actor: Actor; campusId: string; positionKey: string; reason: string }) {
  if (!can(params.actor, "leadership:manage", { campusId: params.campusId })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  if (!canManageAdministrativeAssignments(params.actor, params.campusId)) {
    return { ok: false as const, reason: "ASSIGNMENT_FORBIDDEN" };
  }
  const position = await prisma.campusLeadershipPosition.findUnique({
    where: { campusId_key: { campusId: params.campusId, key: params.positionKey } },
  });
  if (!position) return { ok: false as const, reason: "POSITION_NOT_FOUND" };
  const roleKey = POSITION_ROLE[position.key];
  const role = roleKey ? await prisma.role.findUnique({ where: { key: roleKey } }) : null;
  const current = await prisma.leadershipAssignment.findMany({ where: { positionId: position.id, effectiveUntil: null } });
  await prisma.$transaction(async (tx) => {
    for (const assignment of current) {
      await tx.leadershipAssignment.update({ where: { id: assignment.id }, data: { effectiveUntil: new Date() } });
      if (role) {
        await tx.roleAssignment.updateMany({
          where: { userId: assignment.userId, roleId: role.id, campusId: params.campusId, effectiveUntil: null },
          data: { effectiveUntil: new Date() },
        });
      }
      await endExecutiveAssignmentForSource(tx, "CAMPUS_LEADERSHIP", assignment.id);
    }
  });
  for (const assignment of current) {
    await removePositionTags({ userId: assignment.userId, campusId: params.campusId, positionKey: position.key });
  }
  await recordAudit({
    actorId: actorUserId(params.actor),
    actorType: params.actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(params.actor),
    action: "leadership.position.remove",
    entityType: "CampusLeadershipPosition",
    entityId: position.id,
    reason: params.reason,
  });
  return { ok: true as const };
}

/**
 * Reconciles the FYB Cord designation with the current 500L Family LC.
 * The same person and the same family-head record are retained.
 */
export async function reconcileFybCordDesignations(actor: Actor) {
  const system = can(actor, "system:manage", {});
  const campusIds = actor.assignments
    .filter((a) => a.scopeType === "CAMPUS" && a.campusId && a.permissions.includes("leadership:manage"))
    .map((a) => a.campusId as string);
  if (!system && campusIds.length === 0) return { ok: false as const, reason: "FORBIDDEN" };

  const terms = await prisma.familyHeadTerm.findMany({
    where: { endedAt: null },
    include: { family: { include: { identity: true } } },
  });
  let updated = 0;
  for (const term of terms) {
    if (!system && !campusIds.includes(term.family.campusId)) continue;
    if (term.family.academicLevel === "500") {
      await assignTag({
        userId: term.userId,
        key: "FYB_CORD",
        scope: { campusId: term.family.campusId, familyId: term.familyId },
        assignedById: actorUserId(actor),
      });
    } else {
      await endTag({
        userId: term.userId,
        key: "FYB_CORD",
        scope: { campusId: term.family.campusId, familyId: term.familyId },
      });
    }
    updated++;
  }
  return { ok: true as const, updated };
}
