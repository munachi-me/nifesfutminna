import type { Prisma, PrismaClient, StoredFileVisibility } from "@prisma/client";
import { allCampusPrismas, getCampusPrisma, prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { canPurge, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { recordAudit } from "@/modules/audit/audit.service";
import {
  isPersonalAsset,
  processAssetDeletionJobs,
  queueAssetDeletionJobs,
  type CleanupResult,
} from "@/modules/files/asset-cleanup.service";

export const BULK_CLEANUP_CONFIRMATION = "DELETE SELECTED DATA";

export const BULK_CLEANUP_DATASETS = [
  "users",
  "sessions",
  "auditLogs",
  "dcgGroups",
  "announcements",
  "programs",
  "notifications",
  "email",
  "files",
] as const;

export type BulkCleanupDataset = (typeof BULK_CLEANUP_DATASETS)[number];

export type BulkCleanupFilterInput = {
  campusKey?: string | null;
  from?: string | null;
  to?: string | null;
  auditIds?: readonly string[] | null;
};

export type BulkCleanupFilters = {
  campusKey: string | null;
  campusId: string | null;
  from: Date | null;
  to: Date | null;
  auditIds: string[];
};

export type BulkCleanupCounts = Record<BulkCleanupDataset, number>;

export type BulkCleanupFailure =
  | "FORBIDDEN"
  | "NO_DATASETS"
  | "REASON_REQUIRED"
  | "CONFIRMATION_REQUIRED"
  | "INVALID_DATE"
  | "INVALID_RANGE"
  | "INVALID_CAMPUS";

export type BulkCleanupResult =
  | {
      ok: true;
      deleted: BulkCleanupCounts;
      related: { programs: number; announcements: number; files: number };
      storage?: CleanupResult;
    }
  | { ok: false; reason: BulkCleanupFailure };

export type BulkCleanupPreview =
  | { ok: true; filters: BulkCleanupFilters; counts: BulkCleanupCounts }
  | { ok: false; reason: BulkCleanupFailure };

function emptyCounts(): BulkCleanupCounts {
  return {
    users: 0,
    sessions: 0,
    auditLogs: 0,
    dcgGroups: 0,
    announcements: 0,
    programs: 0,
    notifications: 0,
    email: 0,
    files: 0,
  };
}

function optionalDate(value: string | null | undefined): Date | null | undefined {
  if (!value?.trim()) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

export function parseBulkCleanupFilters(
  input: BulkCleanupFilterInput,
): { ok: true; filters: BulkCleanupFilters } | { ok: false; reason: BulkCleanupFailure } {
  const from = optionalDate(input.from);
  const to = optionalDate(input.to);
  if (from === undefined || to === undefined) return { ok: false, reason: "INVALID_DATE" };
  if (from && to && from > to) return { ok: false, reason: "INVALID_RANGE" };

  return {
    ok: true,
    filters: {
      campusKey: input.campusKey?.trim().toUpperCase() || null,
      campusId: null,
      from,
      to,
      auditIds: [...new Set((input.auditIds ?? []).map((id) => id.trim()).filter(Boolean))],
    },
  };
}

async function resolveFilters(
  input: BulkCleanupFilterInput,
  db: PrismaClient = prisma,
): Promise<{ ok: true; filters: BulkCleanupFilters } | { ok: false; reason: BulkCleanupFailure }> {
  const parsed = parseBulkCleanupFilters(input);
  if (!parsed.ok || !parsed.filters.campusKey) return parsed;

  const campus = await db.campus.findUnique({
    where: { key: parsed.filters.campusKey },
    select: { id: true },
  });
  if (!campus) return { ok: false, reason: "INVALID_CAMPUS" };

  return { ok: true, filters: { ...parsed.filters, campusId: campus.id } };
}

function dateOnly(filters: BulkCleanupFilters): { createdAt?: { gte?: Date; lte?: Date } } {
  if (!filters.from && !filters.to) return {};
  return {
    createdAt: {
      ...(filters.from ? { gte: filters.from } : {}),
      ...(filters.to ? { lte: filters.to } : {}),
    },
  };
}

function contentCampusFilter(campusId: string | null): {
  OR?: Array<Record<string, unknown>>;
} {
  if (!campusId) return {};
  return {
    OR: [
      { campusId },
      { unit: { campusId } },
      { family: { campusId } },
      { dcgGroup: { campusId } },
    ],
  };
}

function buildUserWhere(filters: BulkCleanupFilters): Prisma.UserWhereInput {
  return {
    ...dateOnly(filters),
    ...(filters.campusId ? { campusId: filters.campusId } : {}),
  };
}

function buildSessionWhere(filters: BulkCleanupFilters): Prisma.SessionWhereInput {
  return {
    ...dateOnly(filters),
    ...(filters.campusId ? { user: { campusId: filters.campusId } } : {}),
  };
}

function buildAuditWhere(filters: BulkCleanupFilters): Prisma.AuditLogWhereInput {
  if (filters.auditIds.length > 0) return { id: { in: filters.auditIds } };
  return {
    ...dateOnly(filters),
    ...(filters.campusId ? { actor: { campusId: filters.campusId } } : {}),
  };
}

function buildDcgWhere(filters: BulkCleanupFilters): Prisma.DcgGroupWhereInput {
  return {
    ...dateOnly(filters),
    ...(filters.campusId ? { campusId: filters.campusId } : {}),
  };
}

function buildAnnouncementWhere(filters: BulkCleanupFilters): Prisma.AnnouncementWhereInput {
  return {
    ...dateOnly(filters),
    ...contentCampusFilter(filters.campusId),
  };
}

function buildProgramWhere(filters: BulkCleanupFilters): Prisma.ProgramWhereInput {
  return {
    ...dateOnly(filters),
    ...contentCampusFilter(filters.campusId),
  };
}

function buildFileWhere(filters: BulkCleanupFilters): Prisma.StoredFileWhereInput {
  return {
    ...dateOnly(filters),
    ...(filters.campusId ? { scopeCampusId: filters.campusId } : {}),
  };
}

function buildNotificationWhere(filters: BulkCleanupFilters): Prisma.NotificationWhereInput {
  return {
    ...dateOnly(filters),
    ...(filters.campusId ? { user: { campusId: filters.campusId } } : {}),
  };
}

async function buildEmailWhere(
  filters: BulkCleanupFilters,
  client: Prisma.TransactionClient | PrismaClient,
): Promise<Prisma.EmailDeliveryRecordWhereInput> {
  const base = dateOnly(filters);
  if (!filters.campusId) return base;

  const users = await client.user.findMany({
    where: { campusId: filters.campusId },
    select: { id: true, email: true },
  });
  if (users.length === 0) return { ...base, id: "none" };

  return {
    ...base,
    OR: [
      { relatedUserId: { in: users.map((user) => user.id) } },
      { toEmail: { in: users.map((user) => user.email) } },
    ],
  };
}

export async function previewBulkCleanup(input: BulkCleanupFilterInput, db: PrismaClient = prisma): Promise<BulkCleanupPreview> {
  const resolved = await resolveFilters(input, db);
  if (!resolved.ok) return resolved;
  const { filters } = resolved;

  const [users, sessions, auditLogs, dcgGroups, announcements, programs, files, notifications, email] =
    await Promise.all([
      db.user.count({ where: buildUserWhere(filters) }),
      db.session.count({ where: buildSessionWhere(filters) }),
      db.auditLog.count({ where: buildAuditWhere(filters) }),
      db.dcgGroup.count({ where: buildDcgWhere(filters) }),
      db.announcement.count({ where: buildAnnouncementWhere(filters) }),
      db.program.count({ where: buildProgramWhere(filters) }),
      db.storedFile.count({ where: buildFileWhere(filters) }),
      db.notification.count({ where: buildNotificationWhere(filters) }),
      db.emailDeliveryRecord.count({ where: await buildEmailWhere(filters, db) }),
    ]);

  return {
    ok: true,
    filters,
    counts: {
      users,
      sessions,
      auditLogs,
      dcgGroups,
      announcements,
      programs,
      notifications,
      email,
      files,
    },
  };
}

function selectedDatasets(values: readonly string[]): BulkCleanupDataset[] {
  const seen = new Set<BulkCleanupDataset>();
  for (const value of values) {
    if ((BULK_CLEANUP_DATASETS as readonly string[]).includes(value)) {
      seen.add(value as BulkCleanupDataset);
    }
  }
  return [...seen];
}

export async function performBulkCleanup(
  actor: Actor,
  input: {
    datasets: readonly string[];
    filters: BulkCleanupFilterInput;
    reason: string;
    confirmation: string;
  },
  db: PrismaClient = prisma,
): Promise<BulkCleanupResult> {
  if (!canPurge(actor)) return { ok: false, reason: "FORBIDDEN" };

  const datasets = selectedDatasets(input.datasets);
  if (datasets.length === 0) return { ok: false, reason: "NO_DATASETS" };

  const reason = input.reason.trim().slice(0, 500);
  if (!reason) return { ok: false, reason: "REASON_REQUIRED" };
  if (input.confirmation.trim().toUpperCase() !== BULK_CLEANUP_CONFIRMATION) {
    return { ok: false, reason: "CONFIRMATION_REQUIRED" };
  }

  const resolved = await resolveFilters(input.filters, db);
  if (!resolved.ok) return resolved;
  const { filters } = resolved;
  const selected = new Set(datasets);
  const deleted = emptyCounts();
  const related = { programs: 0, announcements: 0, files: 0 };
  const jobIds = new Set<string>();
  const queuedFiles = new Set<string>();
  const deletedUserIds = new Set<string>();

  const queueFiles = async (
    tx: Prisma.TransactionClient,
    files: Array<{
      id: string;
      storageKey: string;
      resourceType: string;
      visibility: StoredFileVisibility;
      originalName: string;
      category: string;
      ownerId: string | null;
    }>,
  ) => {
    if (files.length === 0) return;
    for (const file of files) queuedFiles.add(file.id);
    const ids = await queueAssetDeletionJobs(tx, files, {
      reason,
      requestedById: actorUserId(actor),
    });
    for (const id of ids) jobIds.add(id);
  };

  await db.$transaction(
    async (tx) => {
      if (selected.has("sessions")) {
        deleted.sessions = (await tx.session.deleteMany({ where: buildSessionWhere(filters) })).count;
      }

      // Audit rows must be removed before users so campus filtering still resolves through the actor relation.
      if (selected.has("auditLogs")) {
        deleted.auditLogs = (await tx.auditLog.deleteMany({ where: buildAuditWhere(filters) })).count;
      }

      if (selected.has("notifications")) {
        deleted.notifications = (await tx.notification.deleteMany({ where: buildNotificationWhere(filters) })).count;
      }

      if (selected.has("email")) {
        deleted.email = (
          await tx.emailDeliveryRecord.deleteMany({ where: await buildEmailWhere(filters, tx) })
        ).count;
      }

      if (selected.has("programs")) {
        const programs = await tx.program.findMany({
          where: buildProgramWhere(filters),
          select: { id: true, files: true },
        });
        for (const program of programs) await queueFiles(tx, program.files);
        if (programs.length > 0) {
          deleted.programs = (
            await tx.program.deleteMany({ where: { id: { in: programs.map((program) => program.id) } } })
          ).count;
        }
      }

      if (selected.has("announcements")) {
        const announcements = await tx.announcement.findMany({
          where: buildAnnouncementWhere(filters),
          select: { id: true, files: true },
        });
        for (const announcement of announcements) await queueFiles(tx, announcement.files);
        if (announcements.length > 0) {
          deleted.announcements = (
            await tx.announcement.deleteMany({
              where: { id: { in: announcements.map((announcement) => announcement.id) } },
            })
          ).count;
        }
      }

      if (selected.has("dcgGroups")) {
        const groups = await tx.dcgGroup.findMany({
          where: buildDcgWhere(filters),
          select: {
            id: true,
            programs: { select: { id: true, files: true } },
            announcements: { select: { id: true, files: true } },
          },
        });

        const linkedProgramIds = groups.flatMap((group) => group.programs.map((program) => program.id));
        const linkedAnnouncementIds = groups.flatMap((group) => group.announcements.map((announcement) => announcement.id));
        for (const group of groups) {
          for (const program of group.programs) await queueFiles(tx, program.files);
          for (const announcement of group.announcements) await queueFiles(tx, announcement.files);
        }

        // A DCG group's programs and announcements are scoped to that group, so they go with it.
        if (linkedAnnouncementIds.length > 0) {
          related.announcements = (
            await tx.announcement.deleteMany({ where: { id: { in: linkedAnnouncementIds } } })
          ).count;
        }
        if (linkedProgramIds.length > 0) {
          related.programs = (
            await tx.program.deleteMany({ where: { id: { in: linkedProgramIds } } })
          ).count;
        }

        const groupIds = groups.map((group) => group.id);
        if (groupIds.length > 0) {
          await tx.roleAssignment.deleteMany({ where: { dcgGroupId: { in: groupIds } } });
          await tx.userTag.deleteMany({ where: { dcgGroupId: { in: groupIds } } });
          deleted.dcgGroups = (await tx.dcgGroup.deleteMany({ where: { id: { in: groupIds } } })).count;
        }
      }

      if (selected.has("files")) {
        const files = await tx.storedFile.findMany({ where: buildFileWhere(filters) });
        deleted.files = files.length;
        await queueFiles(tx, files);
      }

      if (selected.has("users")) {
        const users = await tx.user.findMany({
          where: buildUserWhere(filters),
          select: { id: true, email: true },
        });
        const userIds = users.map((user) => user.id);
        if (userIds.length > 0) {
          const personalFiles = await tx.storedFile.findMany({
            where: {
              OR: [
                { ownerId: { in: userIds } },
                { uploadedById: { in: userIds } },
                { photoOf: { id: { in: userIds } } },
              ],
            },
          });
          await queueFiles(tx, personalFiles.filter(isPersonalAsset));

          await tx.emailDeliveryRecord.deleteMany({
            where: {
              OR: [
                { relatedUserId: { in: userIds } },
                { toEmail: { in: users.map((user) => user.email) } },
              ],
            },
          });
          await tx.securityEvent.deleteMany({ where: { userId: { in: userIds } } });
          deleted.users = (await tx.user.deleteMany({ where: { id: { in: userIds } } })).count;
          for (const id of userIds) deletedUserIds.add(id);
        }
      }
    },
    { timeout: 120_000, maxWait: 10_000 },
  );

  related.files = queuedFiles.size;

  // A database-backed administrator can include their own account in the user purge.
  // Fall back to the system actor so the cleanup audit and storage jobs still have a valid actor.
  const actorId = actorUserId(actor);
  const auditActor = actorId && deletedUserIds.has(actorId)
    ? { ...actor, id: "super_admin", isSuperAdmin: true, assignments: [] }
    : actor;
  const storage = jobIds.size > 0 ? await processAssetDeletionJobs(auditActor, [...jobIds]) : undefined;

  await recordAudit({
    ...actorAuditFields(auditActor),
    action: "system.bulk_cleanup",
    entityType: "System",
    entityId: `bulk-${Date.now()}`,
    before: {
      datasets,
      filters: {
        campus: filters.campusKey,
        from: filters.from?.toISOString() ?? null,
        to: filters.to?.toISOString() ?? null,
      },
    },
    after: { deleted, related, storage },
    reason,
  });

  return { ok: true, deleted, related, storage };
}

/** Preview across both campus databases unless a campus key is supplied. */
export async function previewBulkCleanupAcrossCampuses(input: BulkCleanupFilterInput): Promise<BulkCleanupPreview> {
  const key = normalizeCampusKey(input.campusKey);
  if (key) return previewBulkCleanup(input, getCampusPrisma(key));

  const results = await Promise.all(
    allCampusPrismas().map(({ db }) => previewBulkCleanup({ ...input, campusKey: null }, db)),
  );
  const failed = results.find((result) => !result.ok);
  if (failed && !failed.ok) return failed;
  const okResults = results.filter((result): result is Extract<BulkCleanupPreview, { ok: true }> => result.ok);
  const counts = emptyCounts();
  for (const result of okResults) {
    for (const dataset of BULK_CLEANUP_DATASETS) counts[dataset] += result.counts[dataset];
  }
  return { ok: true, filters: okResults[0]?.filters ?? { campusKey: null, campusId: null, from: null, to: null, auditIds: [] }, counts };
}

/** Perform cleanup in the selected campus DB, or in both when no campus is selected. */
export async function performBulkCleanupAcrossCampuses(
  actor: Actor,
  input: {
    datasets: readonly string[];
    filters: BulkCleanupFilterInput;
    reason: string;
    confirmation: string;
  },
): Promise<BulkCleanupResult> {
  const key = normalizeCampusKey(input.filters.campusKey);
  if (key) return performBulkCleanup(actor, input, getCampusPrisma(key));

  const results = await Promise.all(
    allCampusPrismas().map(({ db }) =>
      performBulkCleanup(actor, { ...input, filters: { ...input.filters, campusKey: null } }, db),
    ),
  );
  const failed = results.find((result) => !result.ok);
  if (failed && !failed.ok) return failed;
  const okResults = results.filter((result): result is Extract<BulkCleanupResult, { ok: true }> => result.ok);
  const deleted = emptyCounts();
  const related = { programs: 0, announcements: 0, files: 0 };
  for (const result of okResults) {
    for (const dataset of BULK_CLEANUP_DATASETS) deleted[dataset] += result.deleted[dataset];
    related.programs += result.related.programs;
    related.announcements += result.related.announcements;
    related.files += result.related.files;
  }
  return { ok: true, deleted, related };
}
