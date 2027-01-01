import { NextResponse, type NextRequest } from "next/server";
import { normalizeCampusKey, prisma } from "@/lib/db/client";
import { runWithCampus } from "@/lib/db/campus-context";
import { recordStorageUsage } from "@/modules/files/files.service";
import { sendProgramReminders } from "@/modules/programs/program-reminders.service";
import { checkExpoPushReceipts } from "@/modules/notifications/services/push.service";
import { sendBirthdayNotificationsForCampus } from "@/modules/birthdays/birthday-notifications.service";
import { publishTodayBirthdays } from "@/modules/birthdays/birthday-celebration.service";
import { runBirthdayFlyerCleanup } from "@/modules/birthdays/birthday-flyer-cleanup.service";
import { runBirthdayNoteCleanup } from "@/modules/birthdays/birthday-note-cleanup.service";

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
  const campuses = await prisma.campus.findMany({ select: { key: true }, orderBy: { sortOrder: "asc" } });
  const campusKeys = campuses
    .map((campus) => normalizeCampusKey(campus.key))
    .filter((key): key is "GK" | "BOSSO" => key !== null);

  const expired = await prisma.attendanceSession.updateMany({
    where: { status: "OPEN", windowEnd: { lt: now } },
    data: { status: "EXPIRED" },
  });
  const reminders = await sendProgramReminders({ now }).catch(() => ({ programs: 0, sent: 0, skipped: 0 }));
  const pushReceipts = await checkExpoPushReceipts(now).catch(() => ({ checked: 0, invalid: 0, failed: 0, pending: 0 }));
  const flyerCleanup = await runBirthdayFlyerCleanup(now).catch(() => ({ status: "failed" as const }));
  const noteCleanup = await runBirthdayNoteCleanup(now).catch(() => ({ status: "failed" as const }));
  const birthdayPublication = await publishTodayBirthdays(now).catch(() => ({ eligible: 0, generated: 0, failed: 0, unpublished: 0 }));
  const birthdays = await Promise.all(
    campusKeys.map((key) =>
      sendBirthdayNotificationsForCampus(key, now).catch(() => ({ campus: key, self: 0, community: 0, admin: 0 })),
    ),
  );
  let storage: "recorded" | "not_configured" | "failed" = "recorded";
  try {
    await runWithCampus("GK", () => recordStorageUsage());
  } catch (error) {
    storage = String((error as Error).message).includes("STORAGE_NOT_CONFIGURED") ? "not_configured" : "failed";
  }

  const results = campusKeys.map((key) => ({
    key,
    expired: key === campusKeys[0] ? expired.count : 0,
    reminders: key === campusKeys[0] ? reminders : { programs: 0, sent: 0, skipped: 0 },
    birthdays: birthdays.find((row) => row.campus === key) ?? { campus: key, self: 0, community: 0, admin: 0 },
    storage,
  }));

  return NextResponse.json({
    ok: true,
    flyerCleanup,
    noteCleanup,
    pushReceipts,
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
      publication: birthdayPublication,
    },
    storage: results.every((row) => row.storage === "recorded") ? "recorded" : results.some((row) => row.storage === "failed") ? "failed" : "not_configured",
    campuses: results,
  });
}
