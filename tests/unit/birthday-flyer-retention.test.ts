import { describe, expect, it, vi } from "vitest";
import {
  cleanupExpiredFlyers,
  computeFlyerExpiry,
  isFlyerLive,
  type FlyerCleanupPort,
} from "@/modules/birthdays/birthday-flyer-retention";

const generatedAt = new Date("2026-12-27T10:00:00.000Z");

function fakePort(overrides: Partial<FlyerCleanupPort> = {}) {
  const port: FlyerCleanupPort = {
    findExpired: vi.fn(async () => []),
    deleteFile: vi.fn(async () => true),
    clearReference: vi.fn(async () => undefined),
    recordRetry: vi.fn(async () => undefined),
    ...overrides,
  };
  return port;
}

describe("calendar-day flyer retention", () => {
  it("expires at the next Lagos midnight, not 24 hours after generation", () => {
    expect(computeFlyerExpiry(generatedAt).toISOString()).toBe("2026-12-27T23:00:00.000Z");
    expect(computeFlyerExpiry(new Date("2026-12-27T22:59:00.000Z")).toISOString()).toBe("2026-12-27T23:00:00.000Z");
    expect(computeFlyerExpiry(new Date("2026-12-27T23:00:00.000Z")).toISOString()).toBe("2026-12-28T23:00:00.000Z");
  });

  it("is live only while READY, attached and strictly before expiry", () => {
    const expiresAt = computeFlyerExpiry(generatedAt);
    const base = { flyerStatus: "READY", flyerFileId: "file-1", flyerExpiresAt: expiresAt };
    expect(isFlyerLive(base, new Date(expiresAt.getTime() - 1))).toBe(true);
    expect(isFlyerLive(base, expiresAt)).toBe(false);
    expect(isFlyerLive({ ...base, flyerStatus: "PENDING" }, generatedAt)).toBe(false);
    expect(isFlyerLive({ ...base, flyerFileId: null }, generatedAt)).toBe(false);
    expect(isFlyerLive({ ...base, flyerExpiresAt: null }, generatedAt)).toBe(false);
  });
});

describe("expired flyer cleanup", () => {
  it("deletes the remote asset first and clears the record only after success", async () => {
    const order: string[] = [];
    const port = fakePort({
      findExpired: async () => [{ occurrenceId: "o1", flyerFileId: "f1", fileCategory: "BIRTHDAY_FLYER" }],
      deleteFile: async () => {
        order.push("delete");
        return true;
      },
      clearReference: async () => {
        order.push("clear");
      },
    });
    const result = await cleanupExpiredFlyers(new Date(), port);
    expect(order).toEqual(["delete", "clear"]);
    expect(result).toEqual({ found: 1, deleted: 1, retryScheduled: 0, skippedNonFlyer: 0 });
  });

  it("keeps the record and schedules a retry when the remote delete fails", async () => {
    const port = fakePort({
      findExpired: async () => [{ occurrenceId: "o1", flyerFileId: "f1", fileCategory: "BIRTHDAY_FLYER" }],
      deleteFile: async () => false,
    });
    const result = await cleanupExpiredFlyers(new Date(), port);
    expect(port.clearReference).not.toHaveBeenCalled();
    expect(port.recordRetry).toHaveBeenCalledWith("o1", "FLYER_DELETE_RETRY");
    expect(result.retryScheduled).toBe(1);
  });

  it("treats a thrown delete the same as a failed delete", async () => {
    const port = fakePort({
      findExpired: async () => [{ occurrenceId: "o1", flyerFileId: "f1", fileCategory: "BIRTHDAY_FLYER" }],
      deleteFile: async () => {
        throw new Error("network");
      },
    });
    const result = await cleanupExpiredFlyers(new Date(), port);
    expect(port.clearReference).not.toHaveBeenCalled();
    expect(result.retryScheduled).toBe(1);
  });

  it("never deletes a file that is not a birthday flyer (templates, profile photos)", async () => {
    const port = fakePort({
      findExpired: async () => [{ occurrenceId: "o1", flyerFileId: "photo-1", fileCategory: "PROFILE_PHOTO" }],
    });
    const result = await cleanupExpiredFlyers(new Date(), port);
    expect(port.deleteFile).not.toHaveBeenCalled();
    expect(port.clearReference).toHaveBeenCalledWith("o1");
    expect(result.skippedNonFlyer).toBe(1);
  });
});
