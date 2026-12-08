import { prisma } from "@/lib/db/client";
import { canPurge, type Actor } from "@/lib/rbac/authorize";
import { canDeleteAnnouncement } from "@/modules/announcements/announcement.rules";
import type { AnnouncementAudience } from "@/modules/announcements/announcement.rules";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { recordAudit } from "@/modules/audit/audit.service";
import {
  findAssetsForMemberCleanup,
  processAssetDeletionJobs,
  queueAssetDeletionJobs,
  type CleanupResult,
} from "@/modules/files/asset-cleanup.service";

const FALLBACK_REASON = "Permanent deletion by Super Administrator";

function normalizedReason(reason: string): string {
  return reason.trim().slice(0, 500) || FALLBACK_REASON;
}

function forbidden() {
  return { ok: false as const, reason: "FORBIDDEN" };
}

function notFound() {
  return { ok: false as const, reason: "NOT_FOUND" };
}

function hasDependencies() {
  return { ok: false as const, reason: "HAS_DEPENDENCIES" };
}

async function finishAssetCleanup(actor: Actor, jobIds: string[]): Promise<CleanupResult | undefined> {
  return jobIds.length > 0 ? processAssetDeletionJobs(actor, jobIds) : undefined;
}

export async function deleteDcgGroup(actor: Actor, groupId: string, reason: string) {
  if (!canPurge(actor)) return forbidden();
  const group = await prisma.dcgGroup.findUnique({
    where: { id: groupId },
    include: {
      campus: { select: { key: true } },
      _count: { select: { memberships: true, programs: true, announcements: true } },
    },
  });
  if (!group) return notFound();
  if (group._count.programs > 0 || group._count.announcements > 0) return hasDependencies();

  const detail = normalizedReason(reason);
  await prisma.$transaction(async (tx) => {
    await tx.roleAssignment.deleteMany({ where: { dcgGroupId: groupId } });
    await tx.userTag.deleteMany({ where: { dcgGroupId: groupId } });
    await tx.dcgGroup.delete({ where: { id: groupId } });
  }, { timeout: 20_000, maxWait: 10_000 });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "dcg.group.delete",
    entityType: "DcgGroup",
    entityId: groupId,
    before: {
      name: group.name,
      location: group.location,
      campus: group.campus.key,
      memberships: group._count.memberships,
    },
    after: { deleted: true },
    reason: detail,
  });
  return { ok: true as const };
}

export async function deleteUnit(actor: Actor, unitId: string, reason: string) {
  if (!canPurge(actor)) return forbidden();
  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    include: {
      campus: { select: { key: true } },
      _count: {
        select: {
          memberships: true,
          applications: true,
          programs: true,
          announcements: true,
          serviceRequests: true,
          files: true,
        },
      },
    },
  });
  if (!unit) return notFound();
  if (
    unit._count.programs > 0 ||
    unit._count.announcements > 0 ||
    unit._count.serviceRequests > 0 ||
    unit._count.files > 0
  ) {
    return hasDependencies();
  }

  const detail = normalizedReason(reason);
  await prisma.$transaction(async (tx) => {
    await tx.roleAssignment.deleteMany({ where: { unitId } });
    await tx.userTag.deleteMany({ where: { unitId } });
    await tx.unit.delete({ where: { id: unitId } });
  }, { timeout: 20_000, maxWait: 10_000 });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "unit.delete",
    entityType: "Unit",
    entityId: unitId,
    before: {
      name: unit.name,
      headDesignation: unit.headDesignation,
      campus: unit.campus.key,
      memberships: unit._count.memberships,
      applications: unit._count.applications,
    },
    after: { deleted: true },
    reason: detail,
  });
  return { ok: true as const };
}

export async function deleteFamily(actor: Actor, familyId: string, reason: string) {
  if (!canPurge(actor)) return forbidden();
  const family = await prisma.campusFamily.findUnique({
    where: { id: familyId },
    include: {
      campus: { select: { key: true } },
      identity: { select: { name: true } },
      _count: { select: { memberships: true, applications: true, headTerms: true, programs: true, announcements: true } },
    },
  });
  if (!family) return notFound();
  const scopedFiles = await prisma.storedFile.count({ where: { scopeFamilyId: familyId } });
  if (family._count.programs > 0 || family._count.announcements > 0 || scopedFiles > 0) return hasDependencies();

  const detail = normalizedReason(reason);
  await prisma.$transaction(async (tx) => {
    await tx.roleAssignment.deleteMany({ where: { familyId } });
    await tx.userTag.deleteMany({ where: { familyId } });
    await tx.campusFamily.delete({ where: { id: familyId } });
    await tx.familyIdentity.deleteMany({
      where: { id: family.familyIdentityId, campusGroups: { none: {} } },
    });
  }, { timeout: 20_000, maxWait: 10_000 });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "family.delete",
    entityType: "CampusFamily",
    entityId: familyId,
    before: {
      identity: family.identity.name,
      level: family.academicLevel,
      campus: family.campus.key,
      memberships: family._count.memberships,
      applications: family._count.applications,
      headTerms: family._count.headTerms,
    },
    after: { deleted: true },
    reason: detail,
  });
  return { ok: true as const };
}

export async function deleteAnnouncement(actor: Actor, announcementId: string, reason: string) {
  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    include: { files: true },
  });
  if (!announcement) return notFound();
  if (
    !canDeleteAnnouncement(actor, {
      audience: announcement.audience as AnnouncementAudience,
      campusId: announcement.campusId,
      unitId: announcement.unitId,
      familyId: announcement.familyId,
      dcgGroupId: announcement.dcgGroupId,
      status: announcement.status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
      expiresAt: announcement.expiresAt,
    })
  ) {
    return forbidden();
  }

  const detail = normalizedReason(reason);
  const jobIds = await prisma.$transaction(async (tx) => {
    const queued = await queueAssetDeletionJobs(tx, announcement.files, {
      reason: detail,
      requestedById: actorUserId(actor),
    });
    await tx.announcement.delete({ where: { id: announcementId } });
    return queued;
  }, { timeout: 20_000, maxWait: 10_000 });
  const cleanup = await finishAssetCleanup(actor, jobIds);
  await recordAudit({
    ...actorAuditFields(actor),
    action: "announcement.delete",
    entityType: "Announcement",
    entityId: announcementId,
    before: {
      title: announcement.title,
      audience: announcement.audience,
      status: announcement.status,
      files: announcement.files.length,
    },
    after: { deleted: true, cleanup },
    reason: detail,
  });
  return { ok: true as const, cleanup };
}

export async function deleteProgram(actor: Actor, programId: string, reason: string) {
  if (!canPurge(actor)) return forbidden();
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      files: true,
      _count: { select: { registrations: true, attendanceSessions: true } },
    },
  });
  if (!program) return notFound();
  if (program._count.attendanceSessions > 0) return { ok: false as const, reason: "HAS_ATTENDANCE_HISTORY" };

  const detail = normalizedReason(reason);
  let jobIds: string[] = [];
  try {
    jobIds = await prisma.$transaction(async (tx) => {
      const queued = await queueAssetDeletionJobs(tx, program.files, {
        reason: detail,
        requestedById: actorUserId(actor),
      });
      await tx.program.delete({ where: { id: programId } });
      return queued;
    }, { timeout: 20_000, maxWait: 10_000 });
  } catch {
    return { ok: false as const, reason: "DELETE_FAILED" };
  }
  const cleanup = await finishAssetCleanup(actor, jobIds);
  await recordAudit({
    ...actorAuditFields(actor),
    action: "program.delete",
    entityType: "Program",
    entityId: programId,
    before: {
      title: program.title,
      scope: program.scope,
      status: program.status,
      registrations: program._count.registrations,
      attendanceSessions: program._count.attendanceSessions,
      files: program.files.length,
    },
    after: { deleted: true, cleanup },
    reason: detail,
  });
  return { ok: true as const, cleanup };
}

export async function deleteMemberPermanently(actor: Actor, userId: string, reason: string) {
  if (!canPurge(actor)) return forbidden();
  if (!actor.isSuperAdmin && actor.id === userId) {
    return { ok: false as const, reason: "SELF_DELETE_FORBIDDEN" };
  }
  const member = await prisma.user.findUnique({
    where: { id: userId },
    select: { id: true, name: true, email: true, status: true, campusId: true },
  });
  if (!member) return notFound();

  const personalAssets = await findAssetsForMemberCleanup(userId);
  const detail = normalizedReason(reason);
  const jobIds = await prisma.$transaction(async (tx) => {
    const queued = await queueAssetDeletionJobs(tx, personalAssets, {
      reason: detail,
      requestedById: actorUserId(actor),
    });
    await tx.emailDeliveryRecord.deleteMany({
      where: { OR: [{ relatedUserId: userId }, { toEmail: member.email }] },
    });
    await tx.securityEvent.deleteMany({ where: { userId } });
    await tx.user.delete({ where: { id: userId } });
    return queued;
  }, { timeout: 20_000, maxWait: 10_000 });
  const cleanup = await finishAssetCleanup(actor, jobIds);
  await recordAudit({
    ...actorAuditFields(actor),
    action: "account.delete.permanent",
    entityType: "User",
    entityId: userId,
    before: {
      campusId: member.campusId,
      status: member.status,
      hadName: Boolean(member.name),
      hadEmail: Boolean(member.email),
      personalAssets: personalAssets.length,
    },
    after: { deleted: true, cleanup },
    reason: detail,
  });
  return { ok: true as const, cleanup };
}
