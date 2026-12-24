import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { notifyMany } from "@/modules/notifications/services/notification.service";
import { can, programScope, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { hasMeaningfulContent, sanitizeRichText } from "@/lib/content/rich-text";
import {
  canPublishAnnouncement,
  canViewAnnouncement,
  memberAudienceWhere,
  validateAnnouncementScope,
  type AnnouncementAudience,
  type ViewerContext,
} from "./announcement.rules";

export interface CreateAnnouncementInput {
  title: string;
  body: string;
  audience: AnnouncementAudience;
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
  dcgGroupId?: string | null;
  programId?: string | null;
  isPinned?: boolean;
  expiresAt?: Date | null;
  publish?: boolean;
}

async function resolveCampus(data: CreateAnnouncementInput): Promise<string | null> {
  if (data.campusId) return data.campusId;
  if (data.unitId) {
    const unit = await prisma.unit.findUnique({ where: { id: data.unitId } });
    return unit?.campusId ?? null;
  }
  if (data.familyId) {
    const family = await prisma.campusFamily.findUnique({ where: { id: data.familyId } });
    return family?.campusId ?? null;
  }
  if (data.dcgGroupId) {
    const group = await prisma.dcgGroup.findUnique({ where: { id: data.dcgGroupId } });
    return group?.campusId ?? null;
  }
  return null;
}

export async function createAnnouncement(actor: Actor, data: CreateAnnouncementInput) {
  if (!data.title.trim()) return { ok: false as const, reason: "TITLE_REQUIRED" };
  if (!hasMeaningfulContent(data.body)) return { ok: false as const, reason: "BODY_REQUIRED" };
  if (data.expiresAt && Number.isNaN(data.expiresAt.getTime())) return { ok: false as const, reason: "INVALID_EXPIRY" };
  if (data.expiresAt && data.expiresAt <= new Date()) return { ok: false as const, reason: "EXPIRY_IN_PAST" };

  const campusId = await resolveCampus(data);
  const scope = {
    audience: data.audience,
    campusId,
    unitId: data.unitId ?? null,
    familyId: data.familyId ?? null,
    dcgGroupId: data.dcgGroupId ?? null,
    status: "DRAFT" as const,
    expiresAt: data.expiresAt ?? null,
  };
  const scopeError = validateAnnouncementScope(scope);
  if (scopeError) return { ok: false as const, reason: scopeError };
  if (!canPublishAnnouncement(actor, scope)) return { ok: false as const, reason: "FORBIDDEN" };

  if (data.programId) {
    const program = await prisma.program.findUnique({
      where: { id: data.programId },
      include: { unit: true, family: true, dcgGroup: true, announcement: true },
    });
    if (!program) return { ok: false as const, reason: "PROGRAM_NOT_FOUND" };
    if (program.announcement) return { ok: false as const, reason: "PROGRAM_ALREADY_LINKED" };
    const programResource = programScope(program);
    if (!can(actor, "announcements:manage", programResource) && !can(actor, "programs:manage", programResource)) {
      return { ok: false as const, reason: "PROGRAM_FORBIDDEN" };
    }
  }

  const announcement = await prisma.announcement.create({
    data: {
      title: data.title.trim(),
      body: sanitizeRichText(data.body),
      audience: data.audience,
      campusId,
      unitId: data.unitId ?? null,
      familyId: data.familyId ?? null,
      dcgGroupId: data.dcgGroupId ?? null,
      programId: data.programId ?? null,
      isPinned: data.isPinned ?? false,
      expiresAt: data.expiresAt ?? null,
      status: data.publish === false ? "DRAFT" : "PUBLISHED",
      createdById: actorUserId(actor),
    },
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "announcement.create",
    entityType: "Announcement",
    entityId: announcement.id,
    after: { title: announcement.title, audience: announcement.audience, status: announcement.status },
  });
  if (announcement.status === "PUBLISHED") await notifyAudience(announcement.id).catch(() => undefined);
  return { ok: true as const, announcementId: announcement.id };
}

async function audienceUserIds(announcement: {
  audience: AnnouncementAudience;
  campusId: string | null;
  unitId: string | null;
  familyId: string | null;
  dcgGroupId: string | null;
}): Promise<string[]> {
  switch (announcement.audience) {
    case "PUBLIC":
      return [];
    case "ALL_MEMBERS":
    case "BOTH_CAMPUSES":
      return (await prisma.user.findMany({ where: { status: "ACTIVE" }, select: { id: true } })).map((u) => u.id);
    case "CAMPUS":
      return (
        await prisma.user.findMany({ where: { status: "ACTIVE", campusId: announcement.campusId ?? "none" }, select: { id: true } })
      ).map((u) => u.id);
    case "UNIT":
      return (
        await prisma.unitMembership.findMany({
          where: { unitId: announcement.unitId ?? "none", status: "ACTIVE" },
          select: { userId: true },
        })
      ).map((m) => m.userId);
    case "FAMILY":
      return (
        await prisma.familyMembership.findMany({
          where: { familyId: announcement.familyId ?? "none", status: "ACTIVE" },
          select: { userId: true },
        })
      ).map((m) => m.userId);
    case "DCG":
      return (
        await prisma.dcgMembership.findMany({
          where: { dcgGroupId: announcement.dcgGroupId ?? "none", status: "ACTIVE" },
          select: { userId: true },
        })
      ).map((m) => m.userId);
    case "DCG_ALL":
      return (
        await prisma.dcgMembership.findMany({
          where: {
            status: "ACTIVE",
            dcgGroup: { campusId: announcement.campusId ?? "none", isActive: true },
          },
          select: { userId: true },
          distinct: ["userId"],
        })
      ).map((m) => m.userId);
    default:
      return [];
  }
}

export async function notifyAudience(announcementId: string): Promise<void> {
  const announcement = await prisma.announcement.findUnique({ where: { id: announcementId } });
  if (!announcement || announcement.status !== "PUBLISHED") return;
  const userIds = await audienceUserIds(announcement);
  await notifyMany({
    userIds,
    title: announcement.title,
    body: announcement.body.slice(0, 500),
    category: "ANNOUNCEMENT",
    link: "/dashboard/announcements",
    email: true,
    dedupeKey: (userId) => `announcement:${announcement.id}:${userId}`,
  });
}


export interface UpdateAnnouncementInput {
  title: string;
  body: string;
  isPinned?: boolean;
  expiresAt?: Date | null;
}

export async function updateAnnouncement(actor: Actor, announcementId: string, data: UpdateAnnouncementInput) {
  if (!data.title.trim()) return { ok: false as const, reason: "TITLE_REQUIRED" };
  if (!hasMeaningfulContent(data.body)) return { ok: false as const, reason: "BODY_REQUIRED" };
  if (data.expiresAt && Number.isNaN(data.expiresAt.getTime())) return { ok: false as const, reason: "INVALID_EXPIRY" };
  if (data.expiresAt && data.expiresAt <= new Date()) return { ok: false as const, reason: "EXPIRY_IN_PAST" };

  const announcement = await prisma.announcement.findUnique({ where: { id: announcementId } });
  if (!announcement) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = {
    audience: announcement.audience as AnnouncementAudience,
    campusId: announcement.campusId,
    unitId: announcement.unitId,
    familyId: announcement.familyId,
    dcgGroupId: announcement.dcgGroupId,
    status: announcement.status,
    expiresAt: data.expiresAt ?? null,
  };
  const scopeError = validateAnnouncementScope(scope);
  if (scopeError) return { ok: false as const, reason: scopeError };
  if (!canPublishAnnouncement(actor, scope)) return { ok: false as const, reason: "FORBIDDEN" };

  const updated = await prisma.announcement.update({
    where: { id: announcementId },
    data: {
      title: data.title.trim(),
      body: sanitizeRichText(data.body),
      isPinned: data.isPinned ?? false,
      expiresAt: data.expiresAt ?? null,
    },
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "announcement.update",
    entityType: "Announcement",
    entityId: announcementId,
    before: { title: announcement.title, pinned: announcement.isPinned },
    after: { title: updated.title, pinned: updated.isPinned },
  });
  return { ok: true as const };
}

export async function publishAnnouncement(actor: Actor, announcementId: string) {
  const announcement = await prisma.announcement.findUnique({ where: { id: announcementId } });
  if (!announcement) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = {
    audience: announcement.audience as AnnouncementAudience,
    campusId: announcement.campusId,
    unitId: announcement.unitId,
    familyId: announcement.familyId,
    dcgGroupId: announcement.dcgGroupId,
    status: "DRAFT" as const,
    expiresAt: announcement.expiresAt,
  };
  if (!canPublishAnnouncement(actor, scope)) return { ok: false as const, reason: "FORBIDDEN" };
  await prisma.announcement.update({ where: { id: announcementId }, data: { status: "PUBLISHED" } });
  await recordAudit({ ...actorAuditFields(actor), action: "announcement.publish", entityType: "Announcement", entityId: announcementId });
  await notifyAudience(announcementId).catch(() => undefined);
  return { ok: true as const };
}

export async function archiveAnnouncement(actor: Actor, announcementId: string) {
  const announcement = await prisma.announcement.findUnique({ where: { id: announcementId } });
  if (!announcement) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = {
    audience: announcement.audience as AnnouncementAudience,
    campusId: announcement.campusId,
    unitId: announcement.unitId,
    familyId: announcement.familyId,
    dcgGroupId: announcement.dcgGroupId,
    status: "DRAFT" as const,
    expiresAt: announcement.expiresAt,
  };
  if (!canPublishAnnouncement(actor, scope)) return { ok: false as const, reason: "FORBIDDEN" };
  await prisma.announcement.update({ where: { id: announcementId }, data: { status: "ARCHIVED" } });
  await recordAudit({ ...actorAuditFields(actor), action: "announcement.archive", entityType: "Announcement", entityId: announcementId });
  return { ok: true as const };
}

export async function listAnnouncementsForMember(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      unitMemberships: { where: { status: "ACTIVE" } },
      familyMemberships: { where: { status: "ACTIVE" } },
      dcgMemberships: { where: { status: "ACTIVE" } },
    },
  });
  if (!user) return [];
  const viewer: ViewerContext = {
    userId: user.id,
    status: user.status,
    campusId: user.campusId,
    unitIds: user.unitMemberships.map((m) => m.unitId),
    familyIds: user.familyMemberships.map((m) => m.familyId),
    dcgGroupIds: user.dcgMemberships.map((m) => m.dcgGroupId),
  };
  const announcements = await prisma.announcement.findMany({
    where: {
      status: "PUBLISHED",
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
      AND: [memberAudienceWhere(viewer)],
    },
    include: {
      files: { where: { visibility: { not: "QUARANTINED" } } },
      campus: { select: { name: true } },
    },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 100,
  });
  return announcements.filter((announcement) =>
    canViewAnnouncement(viewer, {
      audience: announcement.audience as AnnouncementAudience,
      campusId: announcement.campusId,
      unitId: announcement.unitId,
      familyId: announcement.familyId,
      dcgGroupId: announcement.dcgGroupId,
      status: announcement.status,
      expiresAt: announcement.expiresAt,
    }),
  );
}

export async function listPublicAnnouncements() {
  return prisma.announcement.findMany({
    where: {
      status: "PUBLISHED",
      audience: "PUBLIC",
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    },
    include: { files: { where: { visibility: "PUBLIC" } } },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 50,
  });
}

/** Admin list limited to the actor's scopes. */
export async function listAnnouncementsForAdmin(actor: Actor, options: { campusId?: string | null } = {}) {
  const campusFilter = options.campusId
    ? {
        OR: [
          { campusId: options.campusId },
          { unit: { campusId: options.campusId } },
          { family: { campusId: options.campusId } },
          { dcgGroup: { campusId: options.campusId } },
        ],
      }
    : {};
  if (can(actor, "announcements:manage", {})) {
    return prisma.announcement.findMany({
      where: campusFilter,
      include: {
        files: true,
        campus: { select: { key: true, name: true } },
        unit: { select: { name: true, campus: { select: { key: true, name: true } } } },
        family: { select: { identity: { select: { name: true } }, campus: { select: { key: true, name: true } } } },
        dcgGroup: { select: { name: true, campus: { select: { key: true, name: true } } } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
  }
  const campusIds = actor.assignments
    .filter((a) => a.scopeType === "CAMPUS" && a.campusId && a.permissions.includes("announcements:manage"))
    .map((a) => a.campusId as string);
  const unitIds = actor.assignments
    .filter((a) => a.scopeType === "UNIT" && a.unitId && a.permissions.includes("announcements:manage"))
    .map((a) => a.unitId as string);
  const familyIds = actor.assignments
    .filter((a) => a.scopeType === "FAMILY" && a.familyId && a.permissions.includes("announcements:manage"))
    .map((a) => a.familyId as string);
  if (campusIds.length === 0 && unitIds.length === 0 && familyIds.length === 0) return [];
  return prisma.announcement.findMany({
    where: {
      AND: [
        {
          OR: [
            { campusId: { in: campusIds } },
            { unitId: { in: unitIds } },
            { familyId: { in: familyIds } },
            { unit: { campusId: { in: campusIds } } },
            { family: { campusId: { in: campusIds } } },
            { campusId: null, audience: "PUBLIC" },
          ],
        },
        campusFilter,
      ],
    },
    include: {
      files: true,
      campus: { select: { key: true, name: true } },
      unit: { select: { name: true, campus: { select: { key: true, name: true } } } },
      family: { select: { identity: { select: { name: true } }, campus: { select: { key: true, name: true } } } },
      dcgGroup: { select: { name: true, campus: { select: { key: true, name: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
}

export async function getAnnouncementForMember(userId: string, announcementId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      unitMemberships: { where: { status: "ACTIVE" } },
      familyMemberships: { where: { status: "ACTIVE" } },
      dcgMemberships: { where: { status: "ACTIVE" } },
    },
  });
  if (!user) return null;

  const viewer: ViewerContext = {
    userId: user.id,
    status: user.status,
    campusId: user.campusId,
    unitIds: user.unitMemberships.map((m) => m.unitId),
    familyIds: user.familyMemberships.map((m) => m.familyId),
    dcgGroupIds: user.dcgMemberships.map((m) => m.dcgGroupId),
  };
  const announcement = await prisma.announcement.findUnique({
    where: { id: announcementId },
    include: {
      files: { where: { visibility: { not: "QUARANTINED" } } },
      campus: { select: { name: true } },
      unit: { select: { name: true } },
      family: { select: { identity: { select: { name: true } } } },
      dcgGroup: { select: { name: true } },
    },
  });
  if (!announcement) return null;
  const visible = canViewAnnouncement(viewer, {
    audience: announcement.audience as AnnouncementAudience,
    campusId: announcement.campusId,
    unitId: announcement.unitId,
    familyId: announcement.familyId,
    dcgGroupId: announcement.dcgGroupId,
    status: announcement.status,
    expiresAt: announcement.expiresAt,
  });
  return visible ? announcement : null;
}
