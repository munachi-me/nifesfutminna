import { NextResponse, type NextRequest } from "next/server";
import { allCampusPrismas } from "@/lib/db/client";
import { runWithCampus } from "@/lib/db/campus-context";
import { recordStorageUsage } from "@/modules/files/files.service";
import { sendProgramReminders } from "@/modules/programs/program-reminders.service";
import { sendBirthdayNotificationsForCampus } from "@/modules/birthdays/birthday-notifications.service";

/**
 * Scheduled maintenance: expires attendance windows and records storage usage.
 * Protect with CRON_SECRET (Authorization: Bearer ...).
 */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return NextResponse.json({ error: "CRON_NOT_CONFIGURED" }, { status: 503 });
  if (request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "UNAUTHORIZED" }, { status: 401 });
  }

  const now = new Date();
  const campuses = allCampusPrismas();
  const results = await Promise.all(
    campuses.map(async ({ key, db }) => {
      const expired = await db.attendanceSession.updateMany({
        where: { status: "OPEN", windowEnd: { lt: now } },
        data: { status: "EXPIRED" },
      });
      const reminders = await runWithCampus(key, () => sendProgramReminders({ now })).catch(() => ({ programs: 0, sent: 0, skipped: 0 }));
      const birthdays = await sendBirthdayNotificationsForCampus(key, now).catch(() => ({ campus: key, self: 0, community: 0, admin: 0 }));
      let storage: "recorded" | "not_configured" | "failed" = "recorded";
      try {
        await runWithCampus(key, () => recordStorageUsage());
      } catch (error) {
        storage = String((error as Error).message).includes("STORAGE_NOT_CONFIGURED") ? "not_configured" : "failed";
      }
      return { key, expired: expired.count, reminders, birthdays, storage };
    }),
  );

  return NextResponse.json({
    ok: true,
    expiredSessions: results.reduce((total, row) => total + row.expired, 0),
    reminders: {
      programs: results.reduce((total, row) => total + row.reminders.programs, 0),
      sent: results.reduce((total, row) => total + row.reminders.sent, 0),
      skipped: results.reduce((total, row) => total + row.reminders.skipped, 0),
    },
    birthdays: {
      self: results.reduce((total, row) => total + row.birthdays.self, 0),
      community: results.reduce((total, row) => total + row.birthdays.community, 0),
      admin: results.reduce((total, row) => total + row.birthdays.admin, 0),
    },
    storage: results.every((row) => row.storage === "recorded") ? "recorded" : results.some((row) => row.storage === "failed") ? "failed" : "not_configured",
    campuses: results,
  });
}
