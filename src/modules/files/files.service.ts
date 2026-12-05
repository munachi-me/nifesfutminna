import { createHash } from "node:crypto";
import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { canAccessFile } from "@/lib/files/file-access.rules";
import { can, type Actor, type ResourceScope } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import {
  getStorageProvider,
  isStorageConfigured,
  sanitizeFileName,
  validateUpload,
  type StorageProvider,
} from "@/lib/storage";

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
  if (!isStorageConfigured()) throw new Error("STORAGE_NOT_CONFIGURED");

  const scope = params.scope ?? {};
  if (!params.personal && !can(params.actor, "files:manage", scope)) {
    throw new Error("FORBIDDEN");
  }

  const provider: StorageProvider = getStorageProvider();
  const uploaded = await provider.upload({
    name: sanitizeFileName(params.name),
    mimeType: params.mimeType,
    content: params.content,
    visibility: params.visibility ?? "PRIVATE",
    category: params.category,
  });

  const checksum = createHash("sha256").update(params.content).digest("hex");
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
      programId: params.programId,
      announcementId: params.announcementId,
      visibility: params.visibility ?? "PRIVATE",
      mimeType: params.mimeType,
      sizeBytes: params.content.byteLength,
      originalName: sanitizeFileName(params.name),
      checksum,
    },
  });

  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "file.upload",
    entityType: "StoredFile",
    entityId: file.id,
    after: { category: params.category, mimeType: params.mimeType, sizeBytes: params.content.byteLength },
  });
  return { id: file.id };
}

/** Authorization-gated retrieval. Private content is streamed by the server. */
export async function retrieveFile(fileId: string, actor: Actor | null): Promise<Response> {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return new Response("Not found", { status: 404 });

  const decision = canAccessFile(actor, {
    visibility: file.visibility,
    ownerId: file.ownerId,
    scopeCampusId: file.scopeCampusId,
    scopeUnitId: file.scopeUnitId,
    scopeFamilyId: file.scopeFamilyId,
  });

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

  if (!decision.granted) return new Response("Forbidden", { status: 403 });
  if (!isStorageConfigured()) return new Response("Storage not configured", { status: 503 });

  const provider = getStorageProvider();
  if (file.visibility === "PUBLIC") {
    return Response.redirect(
      file.secureUrl ?? provider.publicUrl(file.storageKey, file.resourceType as "image" | "raw", file.format),
      302,
    );
  }

  const upstream = await fetch(provider.privateDownloadUrl(file.storageKey, file.resourceType as "image" | "raw"));
  if (!upstream.ok || !upstream.body) return new Response("Storage error", { status: 502 });
  return new Response(upstream.body, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.originalName)}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}

export async function deleteFile(actor: Actor, fileId: string): Promise<{ ok: boolean; reason?: string }> {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return { ok: false, reason: "NOT_FOUND" };
  const isOwner = file.ownerId === actor.id;
  const scoped = can(actor, "files:manage", {
    campusId: file.scopeCampusId,
    unitId: file.scopeUnitId,
    familyId: file.scopeFamilyId,
  });
  if (!isOwner && !scoped) return { ok: false, reason: "FORBIDDEN" };

  if (isStorageConfigured()) {
    await getStorageProvider()
      .delete(file.storageKey, file.resourceType as "image" | "raw", file.visibility === "PUBLIC" ? "PUBLIC" : "PRIVATE")
      .catch(() => undefined);
  }
  await prisma.storedFile.delete({ where: { id: file.id } });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "file.delete",
    entityType: "StoredFile",
    entityId: file.id,
    before: { key: file.storageKey, category: file.category },
  });
  return { ok: true };
}

export async function recordStorageUsage(): Promise<void> {
  if (!isStorageConfigured()) throw new Error("STORAGE_NOT_CONFIGURED");
  const usage = await getStorageProvider().usage();
  await prisma.storageUsageSnapshot.create({
    data: {
      provider: getStorageProvider().name,
      storageBytes: usage.storageBytes,
      bandwidthBytes: usage.bandwidthBytes,
      transformations: usage.transformations,
      creditsUsed: usage.creditsUsed,
    },
  });
}
