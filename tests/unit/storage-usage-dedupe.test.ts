import { describe, expect, it } from "vitest";
import { storageUsageDedupeKey } from "@/modules/files/files.service";

describe("storage usage dedupe key", () => {
  it("is stable within an hour and changes with provider or hour", () => {
    const first = storageUsageDedupeKey("cloudinary", new Date("2026-01-01T10:01:00.000Z"));
    const sameHour = storageUsageDedupeKey("cloudinary", new Date("2026-01-01T10:59:59.000Z"));
    const nextHour = storageUsageDedupeKey("cloudinary", new Date("2026-01-01T11:00:00.000Z"));
    const otherProvider = storageUsageDedupeKey("other", new Date("2026-01-01T10:01:00.000Z"));
    expect(sameHour).toBe(first);
    expect(nextHour).not.toBe(first);
    expect(otherProvider).not.toBe(first);
  });
});
