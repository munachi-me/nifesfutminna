import { prisma } from "@/lib/db/client";

/**
 * Physical cleanup for expired birthday notes. Access checks use the same
 * expiresAt timestamp, so a note is inaccessible even when this job is delayed.
 * Deleting a note cascades its notification; any remaining expired notification
 * is removed in the same idempotent run.
 */
export async function runBirthdayNoteCleanup(now = new Date()) {
  const [notes, notifications] = await Promise.all([
    prisma.birthdayNote.deleteMany({ where: { expiresAt: { lte: now } } }),
    prisma.notification.deleteMany({ where: { expiresAt: { lte: now } } }),
  ]);
  return { status: "ok" as const, notes: notes.count, notifications: notifications.count };
}
