import { prisma } from "@/lib/db/client";

export interface AttendanceHistoryItem {
  id: string;
  title: string;
  date: Date;
  status: "PRESENT" | "ABSENT" | "EXCUSED";
  markedVia: string;
}

/** Attendance history is only requested for the signed-in member's own profile. */
export async function getMemberAttendanceHistory(userId: string, limit = 8): Promise<AttendanceHistoryItem[]> {
  const now = new Date();
  const records = await prisma.attendanceRecord.findMany({
    where: {
      userId,
      session: {
        windowEnd: { lte: now },
        program: { status: { notIn: ["DRAFT", "CANCELLED", "POSTPONED"] } },
      },
    },
    select: {
      id: true,
      status: true,
      markedVia: true,
      session: {
        select: {
          title: true,
          windowStart: true,
          program: { select: { title: true, startsAt: true } },
        },
      },
    },
    orderBy: { session: { windowStart: "desc" } },
    take: Math.max(1, Math.min(limit, 20)),
  });

  return records.map((record) => ({
    id: record.id,
    title: record.session.program.title || record.session.title || "Fellowship gathering",
    date: record.session.program.startsAt ?? record.session.windowStart,
    status: record.status,
    markedVia: record.markedVia,
  }));
}
