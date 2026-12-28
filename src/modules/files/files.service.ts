import { createHash } from "node:crypto";
import type { StoredFile } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { canAccessFile, type FileAccessDecision } from "@/lib/files/file-access.rules";
import { can, type Actor, type ResourceScope } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import {
  getStorageProvider,
  hasValidFileSignature,
  isStorageConfigured,
  sanitizeFileName,
  validateUpload,
  type StorageProvider,
  type StorageUrlOptions,
} from "@/lib/storage";
import { imageOptimizationProfile, optimizeImageBuffer } from "@/lib/images/optimize-image";
import { processAssetDeletionJobs } from "./asset-cleanup.service";
import { canViewAnnouncement, type AnnouncementAudience, type ViewerContext } from "@/modules/announcements/announcement.rules";

export { validateUpload, configuredLimits, formatBytes } from "@/lib/storage";

export interface UploadFileParams {
  actor: Actor;
  name: string;
  mimeType: string;
  content: Buffer;
  category: string;
  visibility?: "PUBLIC" | "PRIVATE";
  scope?: ResourceScope;
  programId?: string;
  announcementId?: string;
  /** Profile photos are personal; their owner may upload without files:manage. */
  personal?: boolean;
}

export async function uploadFile(params: UploadFileParams): Promise<{ id: string }> {
  const validation = validateUpload(params.mimeType, params.content.byteLength);
  if (!validation.ok) throw new Error(validation.reason);
  if (params.category === "PROFILE_PHOTO" && validation.kind !== "IMAGE") throw new Error("TYPE_NOT_ALLOWED");
  if (!hasValidFileSignature(params.mimeType, params.content)) throw new Error("FILE_SIGNATURE_MISMATCH");
  if (!isStorageConfigured()) throw new Error("STORAGE_NOT_CONFIGURED");

  const scope = params.scope ?? {};
  if (!params.personal && !can(params.actor, "files:manage", scope)) {
    throw new Error("FORBIDDEN");
  }

  const optimized = await optimizeImageBuffer({
    content: params.content,
    mimeType: params.mimeType,
    fileName: params.name,
    profile: imageOptimizationProfile(params.category),
  });
  const content = optimized.content;
  const mimeType = optimized.mimeType;
  const originalName = sanitizeFileName(optimized.fileName);
  const optimizedValidation = validateUpload(mimeType, content.byteLength);
  if (!optimizedValidation.ok) throw new Error(optimizedValidation.reason);
  if (!hasValidFileSignature(mimeType, content)) throw new Error("FILE_SIGNATURE_MISMATCH");

  // Profile photos are public profile content. Every other upload keeps the
  // explicit visibility chosen by the caller.
  const visibility = params.category === "PROFILE_PHOTO" ? "PUBLIC" : (params.visibility ?? "PRIVATE");

  const provider: StorageProvider = getStorageProvider();
  const uploaded = await provider.upload({
    name: originalName,
    mimeType,
    content,
    visibility,
    category: params.category,
  });

  const checksum = createHash("sha256").update(content).digest("hex");
  const file = await prisma.storedFile.create({
    data: {
      storageProvider: provider.name,
      storageKey: uploaded.key,
      resourceType: uploaded.resourceType,
      format: uploaded.format,
      secureUrl: uploaded.secureUrl,
      ownerId: actorUserId(params.actor),
      uploadedById: actorUserId(params.actor),
      category: params.category,
      scopeCampusId: scope.campusId ?? params.actor.campusId ?? null,
      scopeUnitId: scope.unitId ?? null,
      scopeFamilyId: scope.familyId ?? null,
      scopeDcgGroupId: scope.dcgGroupId ?? null,
      programId: params.programId,
      announcementId: params.announcementId,
      visibility,
      mimeType,
      sizeBytes: content.byteLength,
      originalName,
      checksum,
    },
  });

  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "file.upload",
    entityType: "StoredFile",
    entityId: file.id,
    after: {
      category: params.category,
      mimeType,
      sizeBytes: content.byteLength,
      originalMimeType: params.mimeType,
      originalSizeBytes: params.content.byteLength,
      optimized: optimized.optimized,
    },
  });
  return { id: file.id };
}

async function memberViewer(userId: string): Promise<ViewerContext | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      unitMemberships: { where: { status: "ACTIVE" } },
      familyMemberships: { where: { status: "ACTIVE" } },
      dcgMemberships: { where: { status: "ACTIVE" } },
    },
  });
  if (!user) return null;
  return {
    userId: user.id,
    status: user.status,
    campusId: user.campusId,
    unitIds: user.unitMemberships.map((membership) => membership.unitId),
    familyIds: user.familyMemberships.map((membership) => membership.familyId),
    dcgGroupIds: user.dcgMemberships.map((membership) => membership.dcgGroupId),
  };
}

/**
 * Audience-scoped content can be read by the members who can see it, even
 * without an administrative permission. Draft and archived content stays
 * restricted to administrators.
 */
async function canMemberReadDcgResource(
  actor: Actor,
  file: { category: string; scopeCampusId: string | null; scopeDcgGroupId: string | null },
): Promise<boolean> {
  if (file.category !== "DCG_RESOURCE") return false;
  const viewer = await memberViewer(actor.id);
  if (!viewer || viewer.status !== "ACTIVE") return false;
  if (file.scopeDcgGroupId) return (viewer.dcgGroupIds ?? []).includes(file.scopeDcgGroupId);
  return Boolean(viewer.campusId && viewer.campusId === file.scopeCampusId && (viewer.dcgGroupIds ?? []).length > 0);
}

async function canMemberReadContentFile(
  actor: Actor,
  file: { announcementId: string | null; programId: string | null },
): Promise<boolean> {
  if (file.announcementId) {
    const [announcement, viewer] = await Promise.all([
      prisma.announcement.findUnique({ where: { id: file.announcementId } }),
      memberViewer(actor.id),
    ]);
    return Boolean(announcement && canViewAnnouncement(viewer, {
      audience: announcement.audience as AnnouncementAudience,
      campusId: announcement.campusId,
      unitId: announcement.unitId,
      familyId: announcement.familyId,
      dcgGroupId: announcement.dcgGroupId,
      status: announcement.status,
      expiresAt: announcement.expiresAt,
    }));
  }

  if (file.programId) {
    const [program, viewer] = await Promise.all([
      prisma.program.findUnique({ where: { id: file.programId } }),
      memberViewer(actor.id),
    ]);
    if (!program || program.status === "DRAFT" || viewer?.status !== "ACTIVE") return false;
    switch (program.scope) {
      case "CAMPUS":
        return Boolean(viewer.campusId && viewer.campusId === program.campusId);
      case "UNIT":
        return Boolean(program.unitId && viewer.unitIds?.includes(program.unitId));
      case "FAMILY":
        return Boolean(program.familyId && viewer.familyIds?.includes(program.familyId));
      case "DCG":
        return Boolean(program.dcgGroupId && viewer.dcgGroupIds?.includes(program.dcgGroupId));
      default:
        return false;
    }
  }

  return false;
}

async function streamFile(
  file: StoredFile,
  actor: Actor | null,
  decision: FileAccessDecision,
  options: StorageUrlOptions & { logAccess?: boolean; cacheControl?: string } = {},
): Promise<Response> {
  if (options.logAccess !== false) {
    await prisma.fileAccessAudit
      .create({
        data: {
          fileId: file.id,
          actorId: actor ? actorUserId(actor) : null,
          granted: decision.granted,
          detail: decision.granted ? undefined : decision.reason,
        },
      })
      .catch(() => undefined);
  }

  if (!decision.granted) return new Response("Forbidden", { status: 403 });

  const provider = getStorageProvider();
  if (file.visibility === "PUBLIC") {
    const publicUrl = isStorageConfigured()
      ? provider.publicUrl(file.storageKey, file.resourceType as "image" | "raw", file.format, options)
      : file.secureUrl;
    if (publicUrl) return Response.redirect(publicUrl, 302);
  }
  if (!isStorageConfigured()) return new Response("Storage not configured", { status: 503 });

  const upstream = await fetch(provider.privateDownloadUrl(file.storageKey, file.resourceType as "image" | "raw"));
  if (!upstream.ok || !upstream.body) {
    if (file.visibility === "PUBLIC" && file.secureUrl) return Response.redirect(file.secureUrl, 302);
    return new Response("Storage error", { status: 502 });
  }
  return new Response(upstream.body, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.originalName)}"`,
      "Cache-Control": options.cacheControl ?? "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

/** Authorization-gated retrieval. Private content is streamed by the server. */
export async function retrieveFile(fileId: string, actor: Actor | null): Promise<Response> {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return new Response("Not found", { status: 404 });

  let decision = canAccessFile(actor, {
    visibility: file.visibility,
    ownerId: file.ownerId,
    scopeCampusId: file.scopeCampusId,
    scopeUnitId: file.scopeUnitId,
    scopeFamilyId: file.scopeFamilyId,
    scopeDcgGroupId: file.scopeDcgGroupId,
  });
  if (!decision.granted && actor && (file.announcementId || file.programId)) {
    const audienceGranted = await canMemberReadContentFile(actor, file);
    if (audienceGranted) decision = { granted: true };
  }
  if (!decision.granted && actor && file.category === "DCG_RESOURCE") {
    const dcgGranted = await canMemberReadDcgResource(actor, file);
    if (dcgGranted) decision = { granted: true };
  }

  const imageOptions = file.category === "PROFILE_PHOTO"
    ? { width: 640, height: 640, crop: "fill" as const, gravity: "face" as const }
    : undefined;
  return streamFile(file, actor, decision, imageOptions);
}

/**
 * Profile photos are public profile content. They are intentionally readable
 * without the uploader's session so directory cards, public leadership pages
 * and member lists can render them. Other files keep their access rules.
 */
export async function retrieveMemberPhoto(targetUserId: string, actor: Actor | null): Promise<Response> {
  const target = await prisma.user.findUnique({
    where: { id: targetUserId },
    select: {
      id: true,
      photoFileId: true,
      status: true,
    },
  });
  if (!target?.photoFileId || target.status !== "ACTIVE") return new Response("Not found", { status: 404 });

  const file = await prisma.storedFile.findUnique({ where: { id: target.photoFileId } });
  if (!file || file.category !== "PROFILE_PHOTO" || file.visibility === "QUARANTINED") {
    return new Response("Not found", { status: 404 });
  }
  return streamFile(file, actor, { granted: true }, {
    width: 640,
    height: 640,
    crop: "fill",
    gravity: "face",
    logAccess: false,
    cacheControl: "public, max-age=3600, s-maxage=86400",
  });
}

/**
 * Stores a server-generated public asset (for example a birthday flyer)
 * without pretending a member uploaded it. The caller must be a trusted
 * system service; this function is never exposed to a client.
 */
export async function uploadGeneratedFile(params: {
  name: string;
  mimeType: string;
  content: Buffer;
  category: string;
  ownerId: string | null;
  scopeCampusId?: string | null;
  folder?: string;
  description?: string;
  visibility?: "PUBLIC" | "PRIVATE";
}): Promise<StoredFile> {
  const validation = validateUpload(params.mimeType, params.content.byteLength);
  if (!validation.ok) throw new Error(validation.reason);
  if (!hasValidFileSignature(params.mimeType, params.content)) throw new Error("FILE_SIGNATURE_MISMATCH");
  if (!isStorageConfigured()) throw new Error("STORAGE_NOT_CONFIGURED");

  const provider = getStorageProvider();
  const originalName = sanitizeFileName(params.name);
  const uploaded = await provider.upload({
    name: originalName,
    mimeType: params.mimeType,
    content: params.content,
    visibility: params.visibility ?? "PUBLIC",
    category: params.category,
    folder: params.folder ?? "nifes/birthdays",
  });
  const checksum = createHash("sha256").update(params.content).digest("hex");
  const file = await prisma.storedFile.create({
    data: {
      storageProvider: provider.name,
      storageKey: uploaded.key,
      resourceType: uploaded.resourceType,
      format: uploaded.format,
      secureUrl: uploaded.secureUrl,
      ownerId: params.ownerId,
      uploadedById: null,
      category: params.category,
      scopeCampusId: params.scopeCampusId ?? null,
      visibility: params.visibility ?? "PUBLIC",
      mimeType: params.mimeType,
      sizeBytes: params.content.byteLength,
      originalName,
      checksum,
      description: params.description,
    },
  });
  await recordAudit({
    actorType: "SYSTEM",
    actorLabel: "birthday-flyer",
    action: "file.system_upload",
    entityType: "StoredFile",
    entityId: file.id,
    after: { category: params.category, mimeType: params.mimeType, sizeBytes: params.content.byteLength },
  });
  return file;
}

/** Removes a generated asset. Failure is reported so callers can keep the record unpublished. */
export async function deleteSystemFile(fileId: string): Promise<boolean> {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return true;
  try {
    if (isStorageConfigured()) {
      await getStorageProvider().delete(
        file.storageKey,
        file.resourceType as "image" | "raw",
        file.visibility as "PUBLIC" | "PRIVATE",
      );
    }
    await prisma.storedFile.delete({ where: { id: file.id } });
    await recordAudit({
      actorType: "SYSTEM",
      actorLabel: "birthday-flyer",
      action: "file.system_delete",
      entityType: "StoredFile",
      entityId: file.id,
      before: { key: file.storageKey, category: file.category },
    });
    return true;
  } catch {
    return false;
  }
}

export async function deleteFile(actor: Actor, fileId: string): Promise<{ ok: boolean; reason?: string; jobId?: string }> {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return { ok: false, reason: "NOT_FOUND" };
  const isOwner = file.ownerId === actor.id;
  const scoped = can(actor, "files:manage", {
    campusId: file.scopeCampusId,
    unitId: file.scopeUnitId,
    familyId: file.scopeFamilyId,
    dcgGroupId: file.scopeDcgGroupId,
  });
  if (!isOwner && !scoped) return { ok: false, reason: "FORBIDDEN" };
  if (!isStorageConfigured()) return { ok: false, reason: "STORAGE_NOT_CONFIGURED" };

  const job = await prisma.assetDeletionJob.upsert({
    where: { storedFileId: file.id },
    update: {
      status: "PENDING",
      reason: "manual-delete",
      lastError: null,
      nextRetryAt: null,
      requestedById: actorUserId(actor),
    },
    create: {
      storedFileId: file.id,
      storageKey: file.storageKey,
      resourceType: file.resourceType,
      visibility: file.visibility,
      originalName: file.originalName,
      category: file.category,
      ownerId: file.ownerId,
      reason: "manual-delete",
      requestedById: actorUserId(actor),
    },
  });

  const result = await processAssetDeletionJobs(actor, [job.id]);
  if (result.succeeded === 0) {
    const failed = await prisma.assetDeletionJob.findUnique({ where: { id: job.id } });
    return { ok: false, reason: failed?.lastError ?? "STORAGE_DELETE_FAILED", jobId: job.id };
  }

  await recordAudit({
    ...actorAuditFields(actor),
    action: "file.delete",
    entityType: "StoredFile",
    entityId: file.id,
    before: { key: file.storageKey, category: file.category },
    after: { deletionJobId: job.id },
  });
  return { ok: true, jobId: job.id };
}

export function storageUsageDedupeKey(provider: string, now = new Date()): string {
  return `storage-usage:${provider}:${now.toISOString().slice(0, 13)}`;
}

export async function recordStorageUsage(): Promise<void> {
  if (!isStorageConfigured()) throw new Error("STORAGE_NOT_CONFIGURED");
  const storage = getStorageProvider();
  const usage = await storage.usage();
  const dedupeKey = storageUsageDedupeKey(storage.name);
  await prisma.storageUsageSnapshot.upsert({
    where: { dedupeKey },
    update: {
      storageBytes: usage.storageBytes,
      bandwidthBytes: usage.bandwidthBytes,
      transformations: usage.transformations,
      creditsUsed: usage.creditsUsed,
    },
    create: {
      provider: storage.name,
      storageBytes: usage.storageBytes,
      bandwidthBytes: usage.bandwidthBytes,
      transformations: usage.transformations,
      creditsUsed: usage.creditsUsed,
      dedupeKey,
    },
  });
}
