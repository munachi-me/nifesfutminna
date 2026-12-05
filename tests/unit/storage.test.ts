import { afterEach, describe, expect, it } from "vitest";
import { configuredLimits, hasValidFileSignature, validateUpload } from "@/lib/storage";

const original = { ...process.env };

afterEach(() => {
  process.env = { ...original };
});

describe("upload validation", () => {
  it("accepts supported image types", () => {
    expect(validateUpload("image/jpeg", 1024).ok).toBe(true);
    expect(validateUpload("image/png", 1024).ok).toBe(true);
    expect(validateUpload("image/webp", 1024).ok).toBe(true);
  });
  it("accepts PDFs larger than 1 MB", () => {
    expect(validateUpload("application/pdf", 5 * 1024 * 1024).ok).toBe(true);
  });
  it("rejects audio and video uploads", () => {
    expect(validateUpload("audio/mpeg", 1024)).toEqual({ ok: false, reason: "AUDIO_VIDEO_NOT_SUPPORTED" });
    expect(validateUpload("video/mp4", 1024)).toEqual({ ok: false, reason: "AUDIO_VIDEO_NOT_SUPPORTED" });
  });
  it("rejects unsupported types and empty files", () => {
    expect(validateUpload("application/zip", 1024)).toEqual({ ok: false, reason: "TYPE_NOT_ALLOWED" });
    expect(validateUpload("image/png", 0)).toEqual({ ok: false, reason: "EMPTY_FILE" });
  });
  it("enforces configurable limits", () => {
    process.env.MAX_IMAGE_MB = "1";
    expect(validateUpload("image/png", configuredLimits().IMAGE + 1)).toEqual({ ok: false, reason: "FILE_TOO_LARGE" });
  });
  it("checks magic bytes instead of trusting the MIME header", () => {
    expect(hasValidFileSignature("image/png", new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]))).toBe(false);
    expect(hasValidFileSignature("application/pdf", new TextEncoder().encode("%PDF-1.7"))).toBe(true);
    expect(hasValidFileSignature("image/png", new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(true);
    expect(hasValidFileSignature("image/jpeg", new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe(true);
  });
});
