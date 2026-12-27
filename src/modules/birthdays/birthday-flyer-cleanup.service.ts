import { prisma } from "@/lib/db/client";
import { isStorageConfigured } from "@/lib/storage";
import { deleteSystemFile } from "@/modules/files/files.service";
import { cleanupExpiredFlyers, type FlyerCleanupPort } from "./birthday-flyer-retention";

/**
 * Scheduled cleanup of expired birthday flyers, called from the CRON_SECRET
 * protected maintenance route. Refuses to run without storage, so records are
 * never dropped while their Cloudinary assets could still exist.
 */
export async function runBirthdayFlyerCleanup(now = new Date()) {
  if (!isStorageConfigured()) return { status: "storage_not_configured" as const };

  const port: FlyerCleanupPort = {
    async findExpired(at, take) {
      const rows = await prisma.birthdayOccurrence.findMany({
        where: { flyerFileId: { not: null }, flyerExpiresAt: { lte: at } },
        select: { id: true, flyerFileId: true, flyerFile: { select: { category: true } } },
        orderBy: { flyerExpiresAt: "asc" },
        take,
      });
      return rows
        .filter((row): row is typeof row & { flyerFileId: string } => Boolean(row.flyerFileId))
        .map((row) => ({
          occurrenceId: row.id,
          flyerFileId: row.flyerFileId,
          fileCategory: row.flyerFile?.category ?? null,
        }));
    },
    deleteFile: (fileId) => deleteSystemFile(fileId),
    async clearReference(occurrenceId) {
      await prisma.birthdayOccurrence.update({
        where: { id: occurrenceId },
        data: {
          flyerFileId: null,
          flyerExpiresAt: null,
          flyerStatus: "PENDING",
          flyerTemplateVersion: null,
          flyerProfileHash: null,
          flyerError: null,
        },
      });
    },
    async recordRetry(occurrenceId, reason) {
      await prisma.birthdayOccurrence.update({ where: { id: occurrenceId }, data: { flyerError: reason } });
    },
  };

  const result = await cleanupExpiredFlyers(now, port);
  return { status: "ok" as const, ...result };
}
