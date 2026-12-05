import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { canAccessFile } from "@/lib/files/file-access.rules";
import type { Actor } from "@/lib/rbac/authorize";
import { uploadToDrive } from "@/lib/files/drive.service";

/** Configurable per-type limits (spec 9.3 - final limits are an open decision). */
export const FILE_LIMITS = {
  "image/jpeg": { maxBytes: 5 * 1024 * 1024 },
  "image/png": { maxBytes: 5 * 1024 * 1024 },
  "application/pdf": { maxBytes: 25 * 1024 * 1024 }, // PDFs may exceed 1 MB
  "application/msword": { maxBytes: 15 * 1024 * 1024 },
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": { maxBytes: 15 * 1024 * 1024 },
} as const;

export const ALLOWED_MIME = Object.keys(FILE_LIMITS);
export const DISALLOWED: string[] = ["audio/", "video/"]; // no audio/video uploads

export function validateUpload(mimeType: string, sizeBytes: number): { ok: boolean; reason?: string } {
  if (DISALLOWED.some((p) => mimeType.startsWith(p))) return { ok: false, reason: "AUDIO_VIDEO_NOT_SUPPORTED" };
  if (!ALLOWED_MIME.includes(mimeType)) return { ok: false, reason: "TYPE_NOT_ALLOWED" };
  const limit = FILE_LIMITS[mimeType as keyof typeof FILE_LIMITS];
  if (limit && sizeBytes > limit.maxBytes) return { ok: false, reason: "FILE_TOO_LARGE" };
  return { ok: true };
}

export async function uploadFile(params: {
  actor: Actor;
  name: string;
  mimeType: string;
  content: Buffer;
  category: string;
  scope?: { campusId?: string; unitId?: string; familyId?: string };
}): Promise<{ id: string }> {
  const v = validateUpload(params.mimeType, params.content.byteLength);
  if (!v.ok) throw new Error(v.reason);

  let driveFileId: string;
  try {
    const r = await uploadToDrive({ name: params.name, mimeType: params.mimeType, content: params.content });
    driveFileId = r.driveFileId;
  } catch (e) {
    if ((e as Error).message === "DRIVE_NOT_CONFIGURED") throw e;
    // quarantine-on-failure path handled by operator runbook
    throw e;
  }

  const file = await prisma.storedFile.create({
    data: {
      driveFileId,
      ownerId: params.actor.id,
      category: params.category,
      visibility: "PRIVATE",
      mimeType: params.mimeType,
      sizeBytes: params.content.byteLength,
      originalName: params.name,
      scopeCampusId: params.scope?.campusId,
      scopeUnitId: params.scope?.unitId,
      scopeFamilyId: params.scope?.familyId,
    },
  });
  await recordAudit({ actorId: params.actor.id, action: "file.upload", entityType: "StoredFile", entityId: file.id });
  return { id: file.id };
}

/** Authorization-gated retrieval. Never returns raw Drive URLs to clients. */
export async function retrieveFile(fileId: string, actor: Actor | null): Promise<Response> {
  const file = await prisma.storedFile.findUnique({ where: { id: fileId } });
  if (!file) return new Response("Not found", { status: 404 });

  const decision = canAccessFile(actor, {
    visibility: file.visibility as "PUBLIC" | "PRIVATE" | "QUARANTINED",
    ownerId: file.ownerId,
    scopeCampusId: file.scopeCampusId,
    scopeUnitId: file.scopeUnitId,
    scopeFamilyId: file.scopeFamilyId,
  });

  await prisma.fileAccessAudit.create({
    data: { fileId: file.id, actorId: actor?.id, granted: decision.granted, detail: decision.granted ? undefined : decision.reason },
  }).catch(() => undefined);

  if (!decision.granted) return new Response("Forbidden", { status: 403 });
  if (file.visibility === "PUBLIC") {
    return Response.redirect(publicDriveUrl(file.driveFileId), 302);
  }
  const upstream = await (await import("@/lib/files/drive.service")).fetchDriveContent(file.driveFileId);
  if (!upstream.ok || !upstream.body) return new Response("Storage error", { status: 502 });
  return new Response(upstream.body, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename="${encodeURIComponent(file.originalName)}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

/** Public files only: explicitly designated public Drive sharing link. */
function publicDriveUrl(driveFileId: string): string {
  return `https://drive.google.com/uc?id=${driveFileId}`;
}
