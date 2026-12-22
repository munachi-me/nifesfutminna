import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/services/notification.service";
import { revokeAnnouncementExcoForScope } from "@/modules/membership/announcement-exco.service";
import { can, canManageAdministrativeAssignments, type Actor } from "@/lib/rbac/authorize";
import { canTransitionApplication, familyMatchesForum } from "./membership.rules";
import {
  endTag,
  removeFamilyExecutiveTag,
  removeUnitExecutiveTag,
  removeUnitHeadTag,
  syncFamilyExecutiveTag,
  syncFamilyHeadTags,
  syncUnitExecutiveTag,
  syncUnitHeadTag,
} from "@/modules/tags/designation.service";
import { actorAuditFields, actorAuditLabel, actorUserId } from "@/lib/rbac/actor";
import {
  positionPolicyReason,
  assertPositionAssignmentAllowed,
  endExecutiveAssignment,
  endExecutiveAssignmentForSource,
  recordExecutiveAssignment,
} from "@/modules/positions/position-assignments.service";
import type { ExecutiveCategory } from "@/modules/positions/position.types";

async function unitWithCampus(unitId: string) {
  return prisma.unit.findUnique({ where: { id: unitId }, include: { campus: true } });
}

async function familyWithIdentity(familyId: string) {
  return prisma.campusFamily.findUnique({ where: { id: familyId }, include: { identity: true, campus: true } });
}

function canForUnit(actor: Actor, permission: "units:manage" | "units:membership.decide", unit: { id: string; campusId: string }) {
  return can(actor, permission, { unitId: unit.id }) || can(actor, permission, { campusId: unit.campusId });
}

function canForFamily(
  actor: Actor,
  permission: "families:manage" | "families:membership.decide" | "families:head.assign" | "families:reassign",
  family: { id: string; campusId: string },
) {
  return can(actor, permission, { familyId: family.id }) || can(actor, permission, { campusId: family.campusId });
}

// ---------------------------------------------------------------------------
// Unit membership
// ---------------------------------------------------------------------------

export async function applyToUnit(actor: Actor, unitId: string, note?: string) {
  if (actor.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_ACCOUNT" };
  const unit = await unitWithCampus(unitId);
  if (!unit || !unit.isActive) return { ok: false as const, reason: "UNIT_NOT_FOUND" };
  if (unit.campusId !== actor.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };

  const membership = await prisma.unitMembership.findUnique({ where: { unitId_userId: { unitId, userId: actor.id } } });
  if (membership?.status === "ACTIVE") return { ok: false as const, reason: "ALREADY_MEMBER" };
  const pending = await prisma.unitMembershipApplication.findFirst({
    where: { unitId, userId: actor.id, status: "PENDING" },
  });
  if (pending) return { ok: false as const, reason: "ALREADY_PENDING" };

  const application = await prisma.unitMembershipApplication.create({
    data: { unitId, userId: actor.id, note },
  });
  const heads = await prisma.unitMembership.findMany({
    where: { unitId, role: "HEAD", status: "ACTIVE" },
    select: { userId: true },
  });
  await Promise.all(
    heads.map((head) =>
      notify({
        userId: head.userId,
        title: "New unit membership application",
        body: `${actor.id === head.userId ? "A member" : "A member"} applied to ${unit.name}.`,
        category: "MEMBERSHIP",
        context: "ADMIN",
        scope: { type: "UNIT", id: unitId, campusId: unit.campusId },
        link: `/admin/units/${unitId}`,
      }),
    ),
  );
  await recordAudit({ ...actorAuditFields(actor), action: "membership.unit.apply", entityType: "UnitMembershipApplication", entityId: application.id });
  return { ok: true as const, applicationId: application.id };
}

export async function withdrawUnitApplication(actor: Actor, applicationId: string) {
  const application = await prisma.unitMembershipApplication.findUnique({ where: { id: applicationId } });
  if (!application || application.userId !== actor.id) return { ok: false as const, reason: "NOT_FOUND" };
  if (!canTransitionApplication(application.status, "WITHDRAWN")) return { ok: false as const, reason: "INVALID_TRANSITION" };
  await prisma.unitMembershipApplication.update({
    where: { id: application.id },
    data: { status: "WITHDRAWN", decidedAt: new Date(), decidedById: actor.id },
  });
  await recordAudit({ ...actorAuditFields(actor), action: "membership.unit.withdraw", entityType: "UnitMembershipApplication", entityId: application.id });
  return { ok: true as const };
}

export async function leaveUnit(actor: Actor, unitId: string) {
  const membership = await prisma.unitMembership.findUnique({ where: { unitId_userId: { unitId, userId: actor.id } } });
  if (!membership || membership.status !== "ACTIVE") return { ok: false as const, reason: "NOT_MEMBER" };
  if (membership.role === "HEAD") return { ok: false as const, reason: "HEAD_MUST_BE_REPLACED" };
  const unit = await unitWithCampus(unitId);
  await prisma.unitMembership.update({
    where: { id: membership.id },
    data: { status: "LEFT", suspendedAt: new Date(), suspendedById: actor.id, positionTitle: null },
  });
  if (membership.role === "EXECUTIVE" && unit) {
    await removeUnitExecutiveTag({ userId: actor.id, unitId, campusId: unit.campusId });
  }
  await revokeAnnouncementExcoForScope({
    actor,
    userId: actor.id,
    unitId,
    reason: "Member left the unit",
  });
  await recordAudit({ ...actorAuditFields(actor), action: "membership.unit.leave", entityType: "UnitMembership", entityId: membership.id });
  return { ok: true as const };
}

export async function decideUnitApplication(params: {
  actor: Actor;
  applicationId: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
}) {
  const application = await prisma.unitMembershipApplication.findUnique({ where: { id: params.applicationId } });
  if (!application) return { ok: false as const, reason: "NOT_FOUND" };
  const unit = await unitWithCampus(application.unitId);
  if (!unit) return { ok: false as const, reason: "UNIT_NOT_FOUND" };
  if (!canForUnit(params.actor, "units:membership.decide", unit)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  if (!canTransitionApplication(application.status, params.decision)) {
    return { ok: false as const, reason: "INVALID_TRANSITION" };
  }

  await prisma.unitMembershipApplication.update({
    where: { id: application.id },
    data: {
      status: params.decision,
      decisionReason: params.reason,
      decidedById: actorUserId(params.actor),
      decidedAt: new Date(),
    },
  });
  if (params.decision === "APPROVED") {
    await prisma.unitMembership.upsert({
      where: { unitId_userId: { unitId: application.unitId, userId: application.userId } },
      update: { status: "ACTIVE", suspendedAt: null, suspendedById: null },
      create: { unitId: application.unitId, userId: application.userId, status: "ACTIVE" },
    });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "membership.unit.decide",
    entityType: "UnitMembershipApplication",
    entityId: application.id,
    before: { status: application.status },
    after: { status: params.decision },
    reason: params.reason,
  });
  await notify({
    userId: application.userId,
    title: `Unit application ${params.decision.toLowerCase()}`,
    body: `${unit.name}: ${params.reason ?? (params.decision === "APPROVED" ? "Welcome to the unit." : "Application not approved.")}`,
    category: "MEMBERSHIP",
    link: "/units",
    email: true,
  });
  return { ok: true as const };
}


export async function addUnitMember(params: {
  actor: Actor;
  unitId: string;
  userId: string;
  reason?: string;
}) {
  const unit = await unitWithCampus(params.unitId);
  if (!unit || !unit.isActive) return { ok: false as const, reason: "UNIT_NOT_FOUND" };
  if (!canForUnit(params.actor, "units:manage", unit)) return { ok: false as const, reason: "FORBIDDEN" };
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (user.campusId !== unit.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };

  const existing = await prisma.unitMembership.findUnique({
    where: { unitId_userId: { unitId: params.unitId, userId: params.userId } },
  });
  if (existing?.status === "ACTIVE") return { ok: false as const, reason: "ALREADY_MEMBER" };

  const restoredRole = existing?.role === "EXECUTIVE" ? "EXECUTIVE" : "MEMBER";
  const restoredPosition = restoredRole === "EXECUTIVE" ? existing?.positionTitle ?? null : null;
  await prisma.unitMembership.upsert({
    where: { unitId_userId: { unitId: params.unitId, userId: params.userId } },
    update: {
      status: "ACTIVE",
      role: restoredRole,
      positionTitle: restoredPosition,
      suspendedAt: null,
      suspendedById: null,
    },
    create: { unitId: params.unitId, userId: params.userId, status: "ACTIVE", role: "MEMBER" },
  });
  if (restoredRole === "EXECUTIVE" && restoredPosition) {
    await syncUnitExecutiveTag({
      userId: params.userId,
      unitId: params.unitId,
      campusId: unit.campusId,
    });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "membership.unit.add",
    entityType: "UnitMembership",
    entityId: existing?.id ?? params.userId,
    after: { unitId: params.unitId, userId: params.userId },
    reason: params.reason,
  });
  await notify({
    userId: params.userId,
    title: "Added to a unit",
    body: `You were added to ${unit.name}.`,
    category: "MEMBERSHIP",
    link: "/units",
    email: true,
  });
  return { ok: true as const };
}

// ---------------------------------------------------------------------------
// Family membership
// ---------------------------------------------------------------------------

export async function applyToFamily(actor: Actor, familyId: string, note?: string) {
  if (actor.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_ACCOUNT" };
  const family = await familyWithIdentity(familyId);
  if (!family || !family.isActive) return { ok: false as const, reason: "FAMILY_NOT_FOUND" };
  if (family.campusId !== actor.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };

  const user = await prisma.user.findUnique({ where: { id: actor.id }, select: { academicLevel: true } });
  if (!familyMatchesForum(family.academicLevel, user?.academicLevel)) {
    return { ok: false as const, reason: "FORUM_MISMATCH" };
  }

  const activeMembership = await prisma.familyMembership.findFirst({
    where: { userId: actor.id, status: "ACTIVE" },
  });
  if (activeMembership) return { ok: false as const, reason: "ALREADY_IN_FAMILY" };
  const pending = await prisma.familyMembershipApplication.findFirst({
    where: { userId: actor.id, status: "PENDING" },
  });
  if (pending) return { ok: false as const, reason: "ALREADY_PENDING" };

  const application = await prisma.familyMembershipApplication.create({
    data: { familyId, userId: actor.id, note },
  });
  const head = await prisma.familyHeadTerm.findFirst({ where: { familyId, endedAt: null } });
  if (head) {
    await notify({
      userId: head.userId,
      title: "New family membership application",
      body: `A member applied to ${family.identity.name}.`,
      category: "MEMBERSHIP",
      context: "ADMIN",
      scope: { type: "FAMILY", id: familyId, campusId: family.campusId },
      link: `/admin/families/${familyId}`,
    });
  }
  await recordAudit({ ...actorAuditFields(actor), action: "membership.family.apply", entityType: "FamilyMembershipApplication", entityId: application.id });
  return { ok: true as const, applicationId: application.id };
}

export async function decideFamilyApplication(params: {
  actor: Actor;
  applicationId: string;
  decision: "APPROVED" | "REJECTED";
  reason?: string;
}) {
  const application = await prisma.familyMembershipApplication.findUnique({ where: { id: params.applicationId } });
  if (!application) return { ok: false as const, reason: "NOT_FOUND" };
  const family = await familyWithIdentity(application.familyId);
  if (!family) return { ok: false as const, reason: "FAMILY_NOT_FOUND" };
  if (!canForFamily(params.actor, "families:membership.decide", family)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  if (!canTransitionApplication(application.status, params.decision)) {
    return { ok: false as const, reason: "INVALID_TRANSITION" };
  }

  if (params.decision === "APPROVED") {
    const active = await prisma.familyMembership.findFirst({
      where: { userId: application.userId, status: "ACTIVE", familyId: { not: application.familyId } },
    });
    if (active) return { ok: false as const, reason: "ALREADY_IN_FAMILY" };
  }

  await prisma.familyMembershipApplication.update({
    where: { id: application.id },
    data: {
      status: params.decision,
      decisionReason: params.reason,
      decidedById: actorUserId(params.actor),
      decidedAt: new Date(),
    },
  });
  if (params.decision === "APPROVED") {
    await prisma.familyMembership.upsert({
      where: { familyId_userId: { familyId: application.familyId, userId: application.userId } },
      update: { status: "ACTIVE", suspendedAt: null, suspendedById: null },
      create: { familyId: application.familyId, userId: application.userId, status: "ACTIVE" },
    });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "membership.family.decide",
    entityType: "FamilyMembershipApplication",
    entityId: application.id,
    before: { status: application.status },
    after: { status: params.decision },
    reason: params.reason,
  });
  await notify({
    userId: application.userId,
    title: `Family application ${params.decision.toLowerCase()}`,
    body: `${family.identity.name}: ${params.reason ?? (params.decision === "APPROVED" ? "Welcome to the family." : "Application not approved.")}`,
    category: "MEMBERSHIP",
    link: "/families",
    email: true,
  });
  return { ok: true as const };
}


export async function addFamilyMember(params: {
  actor: Actor;
  familyId: string;
  userId: string;
  reason?: string;
}) {
  const family = await familyWithIdentity(params.familyId);
  if (!family || !family.isActive) return { ok: false as const, reason: "FAMILY_NOT_FOUND" };
  if (!canForFamily(params.actor, "families:manage", family)) return { ok: false as const, reason: "FORBIDDEN" };
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (user.campusId !== family.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };
  if (!familyMatchesForum(family.academicLevel, user.academicLevel)) {
    return { ok: false as const, reason: "FORUM_MISMATCH" };
  }

  const activeElsewhere = await prisma.familyMembership.findFirst({
    where: { userId: params.userId, status: "ACTIVE", familyId: { not: params.familyId } },
  });
  if (activeElsewhere) return { ok: false as const, reason: "ALREADY_IN_FAMILY" };
  const existing = await prisma.familyMembership.findUnique({
    where: { familyId_userId: { familyId: params.familyId, userId: params.userId } },
  });
  if (existing?.status === "ACTIVE") return { ok: false as const, reason: "ALREADY_MEMBER" };

  const restoredRole = existing?.role === "EXECUTIVE" ? "EXECUTIVE" : "MEMBER";
  const restoredPosition = restoredRole === "EXECUTIVE" ? existing?.positionTitle ?? null : null;
  await prisma.familyMembership.upsert({
    where: { familyId_userId: { familyId: params.familyId, userId: params.userId } },
    update: {
      status: "ACTIVE",
      role: restoredRole,
      positionTitle: restoredPosition,
      suspendedAt: null,
      suspendedById: null,
    },
    create: { familyId: params.familyId, userId: params.userId, status: "ACTIVE", role: "MEMBER" },
  });
  if (restoredRole === "EXECUTIVE" && restoredPosition) {
    await syncFamilyExecutiveTag({
      userId: params.userId,
      familyId: params.familyId,
      campusId: family.campusId,
    });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "membership.family.add",
    entityType: "FamilyMembership",
    entityId: existing?.id ?? params.userId,
    after: { familyId: params.familyId, userId: params.userId },
    reason: params.reason,
  });
  await notify({
    userId: params.userId,
    title: "Added to a forum",
    body: `You were added to ${family.identity.name}.`,
    category: "MEMBERSHIP",
    link: "/families",
    email: true,
  });
  return { ok: true as const };
}

/** Authorized family reassignment; members cannot do this themselves. */
export async function reassignFamily(params: {
  actor: Actor;
  userId: string;
  familyId: string;
  reason: string;
}) {
  const family = await familyWithIdentity(params.familyId);
  if (!family) return { ok: false as const, reason: "FAMILY_NOT_FOUND" };
  if (!canForFamily(params.actor, "families:reassign", family)) return { ok: false as const, reason: "FORBIDDEN" };
  const user = await prisma.user.findUnique({ where: { id: params.userId }, select: { campusId: true, academicLevel: true } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.campusId !== family.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };
  if (!familyMatchesForum(family.academicLevel, user.academicLevel)) {
    return { ok: false as const, reason: "FORUM_MISMATCH" };
  }

  const previous = await prisma.familyMembership.findMany({ where: { userId: params.userId, status: "ACTIVE" } });
  await prisma.$transaction(async (tx) => {
    await tx.familyMembership.updateMany({
      where: { userId: params.userId, status: "ACTIVE" },
      data: { status: "REMOVED", suspendedAt: new Date(), suspendedById: actorUserId(params.actor), positionTitle: null },
    });
    await tx.familyMembership.upsert({
      where: { familyId_userId: { familyId: params.familyId, userId: params.userId } },
      update: { status: "ACTIVE", suspendedAt: null, suspendedById: null },
      create: { familyId: params.familyId, userId: params.userId, status: "ACTIVE" },
    });
  });
  for (const familyId of [...new Set(previous.map((membership) => membership.familyId))]) {
    await revokeAnnouncementExcoForScope({
      actor: params.actor,
      userId: params.userId,
      familyId,
      reason: `Family reassignment: ${params.reason}`,
    });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "membership.family.reassign",
    entityType: "User",
    entityId: params.userId,
    before: { families: previous.map((m) => m.familyId) },
    after: { familyId: params.familyId },
    reason: params.reason,
  });
  await notify({
    userId: params.userId,
    title: "Family reassignment",
    body: `You have been moved to ${family.identity.name}. Reason: ${params.reason}`,
    category: "MEMBERSHIP",
    email: true,
  });
  return { ok: true as const };
}

// ---------------------------------------------------------------------------
// Family Head and Unit Head assignments (designations + scoped role)
// ---------------------------------------------------------------------------

export async function assignFamilyHead(params: {
  actor: Actor;
  familyId: string;
  userId: string;
  reason: string;
  replace?: boolean;
}) {
  const family = await familyWithIdentity(params.familyId);
  if (!family) return { ok: false as const, reason: "FAMILY_NOT_FOUND" };
  if (!canForFamily(params.actor, "families:head.assign", family)) return { ok: false as const, reason: "FORBIDDEN" };
  if (!canManageAdministrativeAssignments(params.actor, family.campusId)) {
    return { ok: false as const, reason: "ASSIGNMENT_FORBIDDEN" };
  }
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (user.campusId !== family.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };
  if (user.academicLevel !== family.academicLevel) return { ok: false as const, reason: "FORUM_MISMATCH" };

  const current = await prisma.familyHeadTerm.findMany({ where: { familyId: params.familyId, endedAt: null } });
  const replaced = current.filter((term) => term.userId !== params.userId);
  if (replaced.length > 0 && !params.replace) {
    return { ok: false as const, reason: "POSITION_OCCUPIED" };
  }
  const alreadyHead = current.some((term) => term.userId === params.userId);
  const existingTerm = current.find((term) => term.userId === params.userId) ?? null;
  const familyHeadRole = await prisma.role.findUnique({ where: { key: "FAMILY_HEAD" } });
  const candidate = {
    category: family.headCategory as ExecutiveCategory,
    title: `${family.identity.name} Family LC`,
    campusId: family.campusId,
    unitId: null,
    familyId: family.id,
    countsAsMainHouse: false,
    isUnitHead: false,
    isUnitExco: false,
    isForumHead: true,
    isForumExco: false,
    isAssistantCord: false,
    genderEligibility: null,
    sourceType: "FAMILY_HEAD_TERM",
    sourceId: existingTerm?.id ?? null,
  };

  try {
    await prisma.$transaction(async (tx) => {
      await assertPositionAssignmentAllowed({
        db: tx,
        userId: params.userId,
        proposed: candidate,
        member: user,
        ignoreSource: existingTerm ? { sourceType: "FAMILY_HEAD_TERM", sourceId: existingTerm.id } : null,
      });
      if (replaced.length > 0) {
        await tx.familyHeadTerm.updateMany({
          where: { familyId: params.familyId, endedAt: null, userId: { in: replaced.map((term) => term.userId) } },
          data: { endedAt: new Date() },
        });
        await tx.familyMembership.updateMany({
          where: { familyId: params.familyId, role: "HEAD", userId: { in: replaced.map((term) => term.userId) } },
          data: { role: "MEMBER", positionTitle: null },
        });
        if (familyHeadRole) {
          await tx.roleAssignment.updateMany({
            where: { roleId: familyHeadRole.id, familyId: params.familyId, effectiveUntil: null, userId: { in: replaced.map((term) => term.userId) } },
            data: { effectiveUntil: new Date() },
          });
        }
        for (const term of replaced) {
          await endExecutiveAssignmentForSource(tx, "FAMILY_HEAD_TERM", term.id);
        }
      }
      let term = existingTerm;
      if (!alreadyHead) {
        term = await tx.familyHeadTerm.create({
          data: {
            familyId: params.familyId,
            userId: params.userId,
            appointedById: actorUserId(params.actor),
          },
        });
      }
      if (term) {
        await recordExecutiveAssignment(tx, {
          userId: params.userId,
          candidate,
          positionKey: `FAMILY_HEAD:${family.id}`,
          assignedById: actorUserId(params.actor),
          reason: params.reason,
          sourceType: "FAMILY_HEAD_TERM",
          sourceId: term.id,
        });
      }
      await tx.familyMembership.upsert({
        where: { familyId_userId: { familyId: params.familyId, userId: params.userId } },
        update: { status: "ACTIVE", role: "HEAD", positionTitle: null, positionCategory: "FORUM_HEAD", suspendedAt: null, suspendedById: null },
        create: { familyId: params.familyId, userId: params.userId, status: "ACTIVE", role: "HEAD", positionCategory: "FORUM_HEAD" },
      });
      if (familyHeadRole) {
        const existing = await tx.roleAssignment.findFirst({
          where: { userId: params.userId, roleId: familyHeadRole.id, familyId: params.familyId, effectiveUntil: null },
        });
        if (!existing) {
          await tx.roleAssignment.create({
            data: {
              userId: params.userId,
              roleId: familyHeadRole.id,
              scopeType: "FAMILY",
              campusId: family.campusId,
              familyId: params.familyId,
              grantedById: actorUserId(params.actor),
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

  for (const term of replaced) {
    for (const key of ["FAMILY_HEAD", "FYB_CORD"]) {
      await endTag({ userId: term.userId, key, scope: { campusId: family.campusId, familyId: params.familyId } });
    }
  }
  // The FYB Cord is applied to the same person when this family is 500L.
  await syncFamilyHeadTags({
    userId: params.userId,
    familyId: params.familyId,
    campusId: family.campusId,
    familyLevel: family.academicLevel,
    assignedById: actorUserId(params.actor),
  });

  await recordAudit({
    actorId: actorUserId(params.actor),
    actorType: params.actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(params.actor),
    action: replaced.length > 0 ? "family.head.replace" : "family.head.assign",
    entityType: "CampusFamily",
    entityId: params.familyId,
    after: { userId: params.userId, fybCord: family.academicLevel === "500" },
    reason: params.reason,
  });
  await notify({
    userId: params.userId,
    title: "Family LC appointment",
    body: `You are now ${family.identity.name} Family LC${family.academicLevel === "500" ? " and FYB Cord" : ""}.`,
    category: "MEMBERSHIP",
    context: "ADMIN",
    scope: { type: "FAMILY", id: family.id, campusId: family.campusId },
    email: true,
  });
  return { ok: true as const, fybCord: family.academicLevel === "500" };
}

export async function removeFamilyHead(params: {
  actor: Actor;
  familyId: string;
  reason: string;
}) {
  const family = await familyWithIdentity(params.familyId);
  if (!family) return { ok: false as const, reason: "FAMILY_NOT_FOUND" };
  if (!canForFamily(params.actor, "families:head.assign", family)) return { ok: false as const, reason: "FORBIDDEN" };
  if (!canManageAdministrativeAssignments(params.actor, family.campusId)) {
    return { ok: false as const, reason: "ASSIGNMENT_FORBIDDEN" };
  }
  const current = await prisma.familyHeadTerm.findMany({ where: { familyId: params.familyId, endedAt: null } });
  if (current.length === 0) return { ok: false as const, reason: "NOT_FOUND" };
  const role = await prisma.role.findUnique({ where: { key: "FAMILY_HEAD" } });

  await prisma.$transaction(async (tx) => {
    await tx.familyHeadTerm.updateMany({
      where: { familyId: params.familyId, endedAt: null },
      data: { endedAt: new Date() },
    });
    await tx.familyMembership.updateMany({
      where: { familyId: params.familyId, role: "HEAD" },
      data: { role: "MEMBER", positionTitle: null },
    });
    if (role) {
      await tx.roleAssignment.updateMany({
        where: { roleId: role.id, familyId: params.familyId, effectiveUntil: null },
        data: { effectiveUntil: new Date() },
      });
    }
    for (const term of current) {
      await endExecutiveAssignmentForSource(tx, "FAMILY_HEAD_TERM", term.id);
    }
  });
  for (const term of current) {
    for (const key of ["FAMILY_HEAD", "FYB_CORD"]) {
      await endTag({ userId: term.userId, key, scope: { campusId: family.campusId, familyId: params.familyId } });
    }
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "family.head.remove",
    entityType: "CampusFamily",
    entityId: params.familyId,
    before: { holders: current.map((term) => term.userId) },
    reason: params.reason,
  });
  for (const term of current) {
    await notify({
      userId: term.userId,
      title: "Family LC appointment ended",
      body: `Your ${family.identity.name} Family LC appointment has ended.`,
      category: "MEMBERSHIP",
      context: "ADMIN",
      scope: { type: "FAMILY", id: family.id, campusId: family.campusId },
      email: true,
    }).catch(() => undefined);
  }
  return { ok: true as const };
}

export async function assignUnitHead(params: {
  actor: Actor;
  unitId: string;
  userId: string;
  reason: string;
  replace?: boolean;
}) {
  const unit = await unitWithCampus(params.unitId);
  if (!unit) return { ok: false as const, reason: "UNIT_NOT_FOUND" };
  const allowed =
    canForUnit(params.actor, "units:manage", unit) || can(params.actor, "leadership:manage", { campusId: unit.campusId });
  if (!allowed) return { ok: false as const, reason: "FORBIDDEN" };
  if (!canManageAdministrativeAssignments(params.actor, unit.campusId)) {
    return { ok: false as const, reason: "ASSIGNMENT_FORBIDDEN" };
  }
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (user.campusId !== unit.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };

  const unitHeadRole = await prisma.role.findUnique({ where: { key: "UNIT_HEAD" } });
  const current = await prisma.unitMembership.findMany({
    where: { unitId: params.unitId, role: "HEAD", status: "ACTIVE" },
  });
  const replaced = current.filter((membership) => membership.userId !== params.userId);
  if (replaced.length > 0 && !params.replace) {
    return { ok: false as const, reason: "POSITION_OCCUPIED" };
  }
  const existingHead = current.find((membership) => membership.userId === params.userId) ?? null;
  const candidate = {
    category: unit.headCategory as ExecutiveCategory,
    title: unit.headDesignation,
    campusId: unit.campusId,
    unitId: unit.id,
    familyId: null,
    countsAsMainHouse: unit.headCountsAsMainHouse,
    isUnitHead: true,
    isUnitExco: false,
    isForumHead: false,
    isForumExco: false,
    isAssistantCord: false,
    genderEligibility: null,
    sourceType: "UNIT_MEMBERSHIP",
    sourceId: existingHead?.id ?? null,
  };

  try {
    await prisma.$transaction(async (tx) => {
      await assertPositionAssignmentAllowed({
        db: tx,
        userId: params.userId,
        proposed: candidate,
        member: user,
        ignoreSource: existingHead ? { sourceType: "UNIT_MEMBERSHIP", sourceId: existingHead.id } : null,
      });
      if (replaced.length > 0) {
        await tx.unitMembership.updateMany({
          where: { unitId: params.unitId, role: "HEAD", status: "ACTIVE", userId: { in: replaced.map((membership) => membership.userId) } },
          data: { role: "MEMBER", positionTitle: null },
        });
        if (unitHeadRole) {
          await tx.roleAssignment.updateMany({
            where: { roleId: unitHeadRole.id, unitId: params.unitId, effectiveUntil: null, userId: { in: replaced.map((membership) => membership.userId) } },
            data: { effectiveUntil: new Date() },
          });
        }
        for (const membership of replaced) {
          await endExecutiveAssignmentForSource(tx, "UNIT_MEMBERSHIP", membership.id);
        }
      }
      const membership = await tx.unitMembership.upsert({
        where: { unitId_userId: { unitId: params.unitId, userId: params.userId } },
        update: { status: "ACTIVE", role: "HEAD", positionTitle: null, positionCategory: "UNIT_HEAD", suspendedAt: null, suspendedById: null },
        create: { unitId: params.unitId, userId: params.userId, status: "ACTIVE", role: "HEAD", positionCategory: "UNIT_HEAD" },
      });
      await recordExecutiveAssignment(tx, {
        userId: params.userId,
        candidate,
        positionKey: `UNIT_HEAD:${unit.id}`,
        assignedById: actorUserId(params.actor),
        reason: params.reason,
        sourceType: "UNIT_MEMBERSHIP",
        sourceId: membership.id,
      });
      if (unitHeadRole) {
        const existing = await tx.roleAssignment.findFirst({
          where: { userId: params.userId, roleId: unitHeadRole.id, unitId: params.unitId, effectiveUntil: null },
        });
        if (!existing) {
          await tx.roleAssignment.create({
            data: {
              userId: params.userId,
              roleId: unitHeadRole.id,
              scopeType: "UNIT",
              campusId: unit.campusId,
              unitId: params.unitId,
              grantedById: actorUserId(params.actor),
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

  for (const membership of replaced) {
    await removeUnitHeadTag({ userId: membership.userId, unitId: params.unitId, campusId: unit.campusId });
  }
  await syncUnitHeadTag({
    userId: params.userId,
    unitId: params.unitId,
    campusId: unit.campusId,
    assignedById: actorUserId(params.actor),
  });

  await recordAudit({
    actorId: actorUserId(params.actor),
    actorType: params.actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(params.actor),
    action: replaced.length > 0 ? "unit.head.replace" : "unit.head.assign",
    entityType: "Unit",
    entityId: params.unitId,
    after: { userId: params.userId, designation: unit.headDesignation },
    reason: params.reason,
  });
  await notify({
    userId: params.userId,
    title: "Unit Head appointment",
    body: `You are now ${unit.headDesignation} of ${unit.name}.`,
    category: "MEMBERSHIP",
    context: "ADMIN",
    scope: { type: "UNIT", id: unit.id, campusId: unit.campusId },
    email: true,
  });
  return { ok: true as const };
}

export async function removeUnitHead(params: {
  actor: Actor;
  unitId: string;
  reason: string;
}) {
  const unit = await unitWithCampus(params.unitId);
  if (!unit) return { ok: false as const, reason: "UNIT_NOT_FOUND" };
  const allowed =
    canForUnit(params.actor, "units:manage", unit) || can(params.actor, "leadership:manage", { campusId: unit.campusId });
  if (!allowed) return { ok: false as const, reason: "FORBIDDEN" };
  if (!canManageAdministrativeAssignments(params.actor, unit.campusId)) {
    return { ok: false as const, reason: "ASSIGNMENT_FORBIDDEN" };
  }
  const current = await prisma.unitMembership.findMany({
    where: { unitId: params.unitId, role: "HEAD", status: "ACTIVE" },
  });
  if (current.length === 0) return { ok: false as const, reason: "NOT_FOUND" };
  const role = await prisma.role.findUnique({ where: { key: "UNIT_HEAD" } });

  await prisma.$transaction(async (tx) => {
    await tx.unitMembership.updateMany({
      where: { unitId: params.unitId, role: "HEAD", status: "ACTIVE" },
      data: { role: "MEMBER", positionTitle: null },
    });
    if (role) {
      await tx.roleAssignment.updateMany({
        where: { roleId: role.id, unitId: params.unitId, effectiveUntil: null },
        data: { effectiveUntil: new Date() },
      });
    }
    for (const membership of current) {
      await endExecutiveAssignmentForSource(tx, "UNIT_MEMBERSHIP", membership.id);
    }
  });
  for (const membership of current) {
    await removeUnitHeadTag({ userId: membership.userId, unitId: params.unitId, campusId: unit.campusId });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "unit.head.remove",
    entityType: "Unit",
    entityId: params.unitId,
    before: { holders: current.map((membership) => membership.userId) },
    reason: params.reason,
  });
  for (const membership of current) {
    await notify({
      userId: membership.userId,
      title: "Unit Head appointment ended",
      body: `Your appointment as ${unit.headDesignation} of ${unit.name} has ended.`,
      category: "MEMBERSHIP",
      context: "ADMIN",
      scope: { type: "UNIT", id: unit.id, campusId: unit.campusId },
      email: true,
    }).catch(() => undefined);
  }
  return { ok: true as const };
}

export async function setMembershipStatus(params: {
  actor: Actor;
  kind: "unit" | "family";
  membershipId: string;
  status: "SUSPENDED" | "REMOVED" | "ACTIVE";
  reason: string;
}) {
  if (params.kind === "unit") {
    const membership = await prisma.unitMembership.findUnique({ where: { id: params.membershipId } });
    if (!membership) return { ok: false as const, reason: "NOT_FOUND" };
    const unit = await unitWithCampus(membership.unitId);
    if (!unit || !canForUnit(params.actor, "units:manage", unit)) return { ok: false as const, reason: "FORBIDDEN" };
    await prisma.unitMembership.update({
      where: { id: membership.id },
      data: {
        status: params.status,
        positionTitle: params.status === "REMOVED" ? null : membership.positionTitle,
        suspendedAt: params.status === "ACTIVE" ? null : new Date(),
        suspendedById: params.status === "ACTIVE" ? null : actorUserId(params.actor),
      },
    });
    if (params.status !== "ACTIVE" && (membership.role === "EXECUTIVE" || membership.role === "HEAD")) {
      await endExecutiveAssignmentForSource(prisma, "UNIT_MEMBERSHIP", membership.id);
      if (membership.role === "HEAD") {
        await prisma.roleAssignment.updateMany({
          where: { userId: membership.userId, unitId: membership.unitId, effectiveUntil: null, role: { key: "UNIT_HEAD" } },
          data: { effectiveUntil: new Date() },
        });
        await removeUnitHeadTag({ userId: membership.userId, unitId: membership.unitId, campusId: unit.campusId });
      }
    }
    if (params.status !== "ACTIVE" && membership.role === "EXECUTIVE") {
      await removeUnitExecutiveTag({ userId: membership.userId, unitId: membership.unitId, campusId: unit.campusId });
    }
    if (params.status === "ACTIVE" && membership.role === "EXECUTIVE" && membership.positionTitle) {
      await syncUnitExecutiveTag({
        userId: membership.userId,
        unitId: membership.unitId,
        campusId: unit.campusId,
      });
    }
    if (params.status !== "ACTIVE") {
      await revokeAnnouncementExcoForScope({
        actor: params.actor,
        userId: membership.userId,
        unitId: membership.unitId,
        reason: params.reason,
      });
    }
    await recordAudit({
      ...actorAuditFields(params.actor),
      action: "membership.unit.status",
      entityType: "UnitMembership",
      entityId: membership.id,
      before: { status: membership.status },
      after: { status: params.status },
      reason: params.reason,
    });
    return { ok: true as const };
  }

  const membership = await prisma.familyMembership.findUnique({ where: { id: params.membershipId } });
  if (!membership) return { ok: false as const, reason: "NOT_FOUND" };
  const family = await familyWithIdentity(membership.familyId);
  if (!family || !canForFamily(params.actor, "families:manage", family)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  await prisma.familyMembership.update({
    where: { id: membership.id },
    data: {
      status: params.status,
      positionTitle: params.status === "REMOVED" ? null : membership.positionTitle,
      suspendedAt: params.status === "ACTIVE" ? null : new Date(),
      suspendedById: params.status === "ACTIVE" ? null : actorUserId(params.actor),
    },
  });
  if (params.status !== "ACTIVE" && (membership.role === "EXECUTIVE" || membership.role === "HEAD")) {
    await endExecutiveAssignmentForSource(prisma, "FAMILY_MEMBERSHIP", membership.id);
    if (membership.role === "HEAD") {
      await prisma.familyHeadTerm.updateMany({
        where: { userId: membership.userId, familyId: membership.familyId, endedAt: null },
        data: { endedAt: new Date() },
      });
      await prisma.roleAssignment.updateMany({
        where: { userId: membership.userId, familyId: membership.familyId, effectiveUntil: null, role: { key: "FAMILY_HEAD" } },
        data: { effectiveUntil: new Date() },
      });
      await endExecutiveAssignment(prisma, {
        userId: membership.userId,
        familyId: membership.familyId,
        sourceType: "FAMILY_HEAD_TERM",
      });
      for (const key of ["FAMILY_HEAD", "FYB_CORD"]) {
        await endTag({ userId: membership.userId, key, scope: { campusId: family.campusId, familyId: membership.familyId } });
      }
    }
  }
  if (params.status !== "ACTIVE" && membership.role === "EXECUTIVE") {
    await removeFamilyExecutiveTag({ userId: membership.userId, familyId: membership.familyId, campusId: family.campusId });
  }
  if (params.status === "ACTIVE" && membership.role === "EXECUTIVE" && membership.positionTitle) {
    await syncFamilyExecutiveTag({
      userId: membership.userId,
      familyId: membership.familyId,
      campusId: family.campusId,
    });
  }
  if (params.status !== "ACTIVE") {
    await revokeAnnouncementExcoForScope({
      actor: params.actor,
      userId: membership.userId,
      familyId: membership.familyId,
      reason: params.reason,
    });
  }
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "membership.family.status",
    entityType: "FamilyMembership",
    entityId: membership.id,
    before: { status: membership.status },
    after: { status: params.status },
    reason: params.reason,
  });
  return { ok: true as const };
}
