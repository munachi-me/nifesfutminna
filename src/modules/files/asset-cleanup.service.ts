import type { Prisma, StoredFile } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { getStorageProvider, isStorageConfigured } from "@/lib/storage";
import { can, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields } from "@/lib/rbac/actor";
import { recordAudit } from "@/modules/audit/audit.service";

export const CLEANUP_BATCH_SIZE = 50;
const RETRY_MINUTES = [5, 30, 120, 720, 2880];

/** Personal assets are profile photos and owned uploads not referenced by organisational content. */
export function isPersonalAsset(
  file: Pick<StoredFile, "category" | "announcementId" | "programId" | "scopeUnitId" | "scopeFamilyId" | "scopeCampusId">,
): boolean {
  if (file.category === "PROFILE_PHOTO") return true;
  // Attachments and scoped organisational documents survive account deletion.
  return !file.announcementId && !file.programId && !file.scopeUnitId && !file.scopeFamilyId && !file.scopeCampusId;
}

export async function findAssetsForMemberCleanup(userId: string) {
  const user = await prisma.user.findUnique({ where: { id: userId }, select: { photoFileId: true } });
  const files = await prisma.storedFile.findMany({
    where: {
      OR: [
        { ownerId: userId },
        { uploadedById: userId },
        { photoOf: { id: userId } },
        ...(user?.photoFileId ? [{ id: user.photoFileId }] : []),
      ],
    },
  });
  return files.filter(isPersonalAsset);
}

type DeletableAsset = Pick<
  StoredFile,
  | "id"
  | "storageKey"
  | "resourceType"
  | "visibility"
  | "originalName"
  | "category"
  | "ownerId"
>;

export async function queueAssetDeletionJobs(
  tx: Prisma.TransactionClient,
  files: readonly DeletableAsset[],
  params: { reason: string; requestedById: string | null; requestId?: string | null },
): Promise<string[]> {
  const jobIds: string[] = [];
  for (const file of files) {
    const job = await tx.assetDeletionJob.upsert({
      where: { storedFileId: file.id },
      update: { requestId: params.requestId ?? null, reason: params.reason },
      create: {
        storedFileId: file.id,
        storageKey: file.storageKey,
        resourceType: file.resourceType,
        visibility: file.visibility,
        originalName: file.originalName,
        category: file.category,
        ownerId: file.ownerId,
        requestId: params.requestId ?? null,
        reason: params.reason,
        requestedById: params.requestedById,
      },
    });
    if (job.status !== "SUCCEEDED" && job.status !== "SKIPPED") jobIds.push(job.id);
  }
  return jobIds;
}

export async function queueAccountCleanup(
  tx: Prisma.TransactionClient,
  params: { userId: string; requestId: string; reason: string; requestedById: string | null },
): Promise<string[]> {
  const user = await tx.user.findUnique({ where: { id: params.userId }, select: { photoFileId: true } });
  const files = await tx.storedFile.findMany({
    where: {
      OR: [
        { ownerId: params.userId },
        { uploadedById: params.userId },
        { photoOf: { id: params.userId } },
        ...(user?.photoFileId ? [{ id: user.photoFileId }] : []),
      ],
    },
  });
  return queueAssetDeletionJobs(tx, files.filter(isPersonalAsset), params);
}

export interface CleanupResult {
  queued: number;
  succeeded: number;
  failed: number;
  skipped: number;
  remaining: number;
}

function retryDelay(attempts: number): Date {
  const minutes = RETRY_MINUTES[Math.min(attempts - 1, RETRY_MINUTES.length - 1)] ?? 5;
  return new Date(Date.now() + minutes * 60_000);
}

/**
 * Best-effort, idempotent provider cleanup. A database file row is removed only
 * after Cloudinary confirms deletion, so the two stores cannot silently drift.
 */
export async function processAssetDeletionJobs(actor: Actor, jobIds: string[]): Promise<CleanupResult> {
  const result: CleanupResult = { queued: jobIds.length, succeeded: 0, failed: 0, skipped: 0, remaining: 0 };
  if (jobIds.length === 0) return result;

  const jobs = await prisma.assetDeletionJob.findMany({
    where: { id: { in: jobIds }, status: { in: ["PENDING", "FAILED"] } },
    take: CLEANUP_BATCH_SIZE,
  });

  for (const job of jobs) {
    const attempts = job.attempts + 1;
    await prisma.assetDeletionJob.update({
      where: { id: job.id },
      data: { status: "RUNNING", attempts, lastAttemptAt: new Date() },
    });

    if (!isStorageConfigured()) {
      await prisma.assetDeletionJob.update({
        where: { id: job.id },
        data: {
          status: "FAILED",
          lastError: "STORAGE_NOT_CONFIGURED",
          nextRetryAt: retryDelay(attempts),
        },
      });
      result.failed++;
      continue;
    }

    try {
      await getStorageProvider().delete(
        job.storageKey,
        job.resourceType as "image" | "raw",
        job.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE",
      );
      await prisma.$transaction(async (tx) => {
        await tx.assetDeletionJob.update({
          where: { id: job.id },
          data: { status: "SUCCEEDED", completedAt: new Date(), lastError: null, nextRetryAt: null },
        });
        if (job.storedFileId) await tx.storedFile.deleteMany({ where: { id: job.storedFileId } });
      });
      result.succeeded++;
      await recordAudit({
        ...actorAuditFields(actor),
        action: "file.cleanup.succeeded",
        entityType: "AssetDeletionJob",
        entityId: job.id,
        after: { storageKey: job.storageKey, category: job.category, attempts },
      });
    } catch (error) {
      const message = String((error as Error).message ?? error).slice(0, 500);
      await prisma.assetDeletionJob.update({
        where: { id: job.id },
        data: { status: "FAILED", lastError: message, nextRetryAt: retryDelay(attempts) },
      });
      result.failed++;
      await recordAudit({
        ...actorAuditFields(actor),
        action: "file.cleanup.failed",
        entityType: "AssetDeletionJob",
        entityId: job.id,
        after: { storageKey: job.storageKey, error: message, attempts },
      });
    }
  }

  result.remaining = await prisma.assetDeletionJob.count({
    where: { status: { in: ["PENDING", "RUNNING", "FAILED"] } },
  });
  return result;
}

export async function completeCleanupRequest(requestId: string): Promise<void> {
  const unresolved = await prisma.assetDeletionJob.count({
    where: { requestId, status: { notIn: ["SUCCEEDED", "SKIPPED"] } },
  });
  if (unresolved === 0) {
    await prisma.accountDeletionRequest.update({
      where: { id: requestId },
      data: { cleanupCompletedAt: new Date() },
    }).catch(() => undefined);
  }
}

export async function retryAssetDeletionJobs(actor: Actor, jobIds?: string[]) {
  if (!can(actor, "system:manage", {})) return { ok: false as const, reason: "FORBIDDEN" };
  const candidates = await prisma.assetDeletionJob.findMany({
    where: {
      status: "FAILED",
      ...(jobIds?.length ? { id: { in: jobIds } } : {}),
    },
    select: { id: true, requestId: true },
    take: CLEANUP_BATCH_SIZE,
  });
  if (candidates.length === 0) return { ok: true as const, result: { queued: 0, succeeded: 0, failed: 0, skipped: 0, remaining: 0 } };
  await prisma.assetDeletionJob.updateMany({
    where: { id: { in: candidates.map((job) => job.id) } },
    data: { status: "PENDING", lastError: null },
  });
  const result = await processAssetDeletionJobs(actor, candidates.map((job) => job.id));
  const requestIds = [...new Set(candidates.map((job) => job.requestId).filter(Boolean))] as string[];
  await Promise.all(requestIds.map(completeCleanupRequest));
  return { ok: true as const, result };
}

export async function listAssetDeletionJobs(params: { status?: string; take?: number } = {}, db = prisma) {
  return db.assetDeletionJob.findMany({
    where: params.status ? { status: params.status as never } : {},
    include: {
      request: { include: { user: { select: { id: true, name: true, anonymizedAt: true } } } },
      storedFile: { select: { id: true, secureUrl: true, mimeType: true } },
    },
    orderBy: [{ status: "asc" }, { requestedAt: "desc" }],
    take: params.take ?? 100,
  });
}

export async function getAssetCleanupSummary(db = prisma) {
  const [pending, failed, succeeded, skipped] = await Promise.all([
    db.assetDeletionJob.count({ where: { status: { in: ["PENDING", "RUNNING"] } } }),
    db.assetDeletionJob.count({ where: { status: "FAILED" } }),
    db.assetDeletionJob.count({ where: { status: "SUCCEEDED" } }),
    db.assetDeletionJob.count({ where: { status: "SKIPPED" } }),
  ]);
  return { pending, failed, succeeded, skipped };
}

/** Orphan candidates are unreferenced files older than a day; never auto-deleted. */
export async function listOrphanAssetCandidates(db = prisma) {
  const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return db.storedFile.findMany({
    where: {
      ownerId: null,
      uploadedById: null,
      announcementId: null,
      programId: null,
      photoOf: { is: null },
      createdAt: { lt: cutoff },
      deletionJobs: { none: { status: { in: ["PENDING", "RUNNING"] } } },
    },
    include: { campus: { select: { key: true } } },
    orderBy: { createdAt: "asc" },
    take: 50,
  });
}
