import { afterEach, describe, expect, it } from "vitest";
import { configuredLimits, validateUpload } from "@/lib/storage";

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
});
