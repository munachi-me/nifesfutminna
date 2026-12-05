import { cloudinaryProvider } from "./cloudinary.provider";
import type { StorageProvider } from "./types";

export type { StorageProvider, StorageUploadInput, StorageUploadResult, StorageUsage } from "./types";

const MB = 1024 * 1024;

export type FileKind = "IMAGE" | "PDF" | "DOCUMENT";

export const ALLOWED_MIME_TYPES: Record<string, FileKind> = {
  "image/jpeg": "IMAGE",
  "image/png": "IMAGE",
  "image/webp": "IMAGE",
  "application/pdf": "PDF",
  "application/msword": "DOCUMENT",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": "DOCUMENT",
};

export const DISALLOWED_PREFIXES = ["audio/", "video/"] as const;

export function configuredLimits() {
  return {
    IMAGE: Number(process.env.MAX_IMAGE_MB ?? 5) * MB,
    PDF: Number(process.env.MAX_PDF_MB ?? 25) * MB,
    DOCUMENT: Number(process.env.MAX_DOC_MB ?? 15) * MB,
  };
}

export type UploadValidation =
  | { ok: true; kind: FileKind }
  | { ok: false; reason: "AUDIO_VIDEO_NOT_SUPPORTED" | "TYPE_NOT_ALLOWED" | "FILE_TOO_LARGE" | "EMPTY_FILE" };

/** Pure validation. No provider calls, so it is unit-testable. */
export function validateUpload(mimeType: string, sizeBytes: number): UploadValidation {
  if (DISALLOWED_PREFIXES.some((prefix) => mimeType.startsWith(prefix))) {
    return { ok: false, reason: "AUDIO_VIDEO_NOT_SUPPORTED" };
  }
  const kind = ALLOWED_MIME_TYPES[mimeType];
  if (!kind) return { ok: false, reason: "TYPE_NOT_ALLOWED" };
  if (sizeBytes <= 0) return { ok: false, reason: "EMPTY_FILE" };
  if (sizeBytes > configuredLimits()[kind]) return { ok: false, reason: "FILE_TOO_LARGE" };
  return { ok: true, kind };
}

/** Magic-byte check: a client-supplied MIME type alone is not trustworthy. */
export function hasValidFileSignature(mimeType: string, content: Uint8Array): boolean {
  const startsWith = (...bytes: number[]) => bytes.every((byte, index) => content[index] === byte);
  const ascii = (offset: number, text: string) =>
    [...text].every((character, index) => content[offset + index] === character.charCodeAt(0));

  switch (mimeType) {
    case "image/jpeg":
      return startsWith(0xff, 0xd8, 0xff);
    case "image/png":
      return startsWith(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
    case "image/webp":
      return ascii(0, "RIFF") && ascii(8, "WEBP");
    case "application/pdf":
      return ascii(0, "%PDF-");
    case "application/msword":
    case "application/vnd.openxmlformats-officedocument.wordprocessingml.document":
      // OLE compound document or ZIP container (DOCX).
      return startsWith(0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1) || startsWith(0x50, 0x4b, 0x03, 0x04);
    default:
      return false;
  }
}

export function getStorageProvider(): StorageProvider {
  // Single provider today. Add a new implementation and select it here.
  return cloudinaryProvider;
}

export function isStorageConfigured(): boolean {
  return getStorageProvider().isConfigured();
}

export function sanitizeFileName(name: string): string {
  return name.replace(/[^\w.\-() ]+/g, "_").slice(0, 160);
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  return `${(bytes / 1024 ** index).toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}
