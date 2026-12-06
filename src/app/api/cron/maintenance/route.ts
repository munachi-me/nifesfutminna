import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/db/client";
import { recordStorageUsage } from "@/modules/files/files.service";
import { sendProgramReminders } from "@/modules/programs/program-reminders.service";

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
  const expired = await prisma.attendanceSession.updateMany({
    where: { status: "OPEN", windowEnd: { lt: now } },
    data: { status: "EXPIRED" },
  });

  const reminders = await sendProgramReminders({ now }).catch(() => ({ programs: 0, sent: 0, skipped: 0 }));

  let storage: "recorded" | "not_configured" | "failed" = "recorded";
  try {
    await recordStorageUsage();
  } catch (error) {
    storage = String((error as Error).message).includes("STORAGE_NOT_CONFIGURED") ? "not_configured" : "failed";
  }

  return NextResponse.json({ ok: true, expiredSessions: expired.count, reminders, storage });
}
