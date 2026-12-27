/**
 * 24-hour retention for generated birthday flyers. This module is pure (no
 * database or storage imports) so the rules can be unit tested. The Prisma and
 * Cloudinary wiring lives in birthday-flyer-cleanup.service.ts.
 */

export const FLYER_RETENTION_MS = 24 * 60 * 60 * 1000;

/** Expiry is 24 hours after successful generation, not midnight or the end of the birthday. */
export function computeFlyerExpiry(generatedAt: Date): Date {
  return new Date(generatedAt.getTime() + FLYER_RETENTION_MS);
}

export interface FlyerState {
  flyerStatus: string;
  flyerFileId: string | null;
  flyerExpiresAt: Date | null;
}

/** A flyer may be served or reused only while it is READY, attached and strictly before expiry. */
export function isFlyerLive(state: FlyerState, now: Date = new Date()): boolean {
  return (
    state.flyerStatus === "READY" &&
    Boolean(state.flyerFileId) &&
    state.flyerExpiresAt !== null &&
    state.flyerExpiresAt.getTime() > now.getTime()
  );
}

export interface ExpiredFlyer {
  occurrenceId: string;
  flyerFileId: string;
  fileCategory: string | null;
}

export interface FlyerCleanupPort {
  findExpired(now: Date, take: number): Promise<ExpiredFlyer[]>;
  /** Deletes the remote asset first, then its record. Resolves false if the remote delete failed. */
  deleteFile(fileId: string): Promise<boolean>;
  /** Detaches the flyer from the occurrence. Only called once the asset is gone (or was never a flyer). */
  clearReference(occurrenceId: string): Promise<void>;
  /** Keeps the row and its expiry so the next run retries the deletion. */
  recordRetry(occurrenceId: string, reason: string): Promise<void>;
}

export interface FlyerCleanupResult {
  found: number;
  deleted: number;
  retryScheduled: number;
  skippedNonFlyer: number;
}

export async function cleanupExpiredFlyers(
  now: Date,
  port: FlyerCleanupPort,
  batchSize = 50,
): Promise<FlyerCleanupResult> {
  const expired = await port.findExpired(now, batchSize);
  const result: FlyerCleanupResult = { found: expired.length, deleted: 0, retryScheduled: 0, skippedNonFlyer: 0 };

  for (const item of expired) {
    // Only BIRTHDAY_FLYER assets may be deleted. Templates and profile photos are never touched.
    if (item.fileCategory !== "BIRTHDAY_FLYER") {
      await port.clearReference(item.occurrenceId);
      result.skippedNonFlyer += 1;
      continue;
    }

    let removed = false;
    try {
      removed = await port.deleteFile(item.flyerFileId);
    } catch {
      removed = false;
    }

    if (removed) {
      await port.clearReference(item.occurrenceId);
      result.deleted += 1;
    } else {
      // Never drop the record while the remote asset may still exist.
      await port.recordRetry(item.occurrenceId, "FLYER_DELETE_RETRY");
      result.retryScheduled += 1;
    }
  }
  return result;
}
