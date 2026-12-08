import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdUserIds: string[] = [];
const createdProgramIds: string[] = [];

async function createProgram(input: {
  title: string;
  status: "SCHEDULED" | "CANCELLED";
  startsAt: Date;
  campusId: string;
  sessionStatus: "CLOSED" | "OPEN";
  windowStart: Date;
  windowEnd: Date;
}) {
  const program = await prisma.program.create({
    data: {
      title: input.title,
      scope: "CAMPUS",
      campusId: input.campusId,
      status: input.status,
      startsAt: input.startsAt,
      endsAt: input.windowEnd,
      attendanceSessions: {
        create: {
          status: input.sessionStatus,
          windowStart: input.windowStart,
          windowEnd: input.windowEnd,
        },
      },
    },
    include: { attendanceSessions: true },
  });
  createdProgramIds.push(program.id);
  return program;
}

suite("attendance KPI service", () => {
  afterAll(async () => {
    if (createdProgramIds.length) await prisma.program.deleteMany({ where: { id: { in: createdProgramIds } } });
    if (createdUserIds.length) await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  });

  it("counts only finalized, non-cancelled sessions and reflects PRESENT records", async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    const email = `qa-kpi-${suffix}@example.com`;
    const user = await prisma.user.create({
      data: { name: "QA KPI Member", email, emailVerified: true, status: "ACTIVE", campusId: campus.id },
    });
    createdUserIds.push(user.id);

    const past = new Date(Date.now() - 3 * 60 * 60 * 1000);
    const future = new Date(Date.now() + 3 * 60 * 60 * 1000);
    const eligible = await createProgram({
      title: "QA eligible KPI program",
      status: "SCHEDULED",
      startsAt: past,
      campusId: campus.id,
      sessionStatus: "CLOSED",
      windowStart: new Date(past.getTime() - 60 * 60 * 1000),
      windowEnd: past,
    });
    const cancelled = await createProgram({
      title: "QA cancelled KPI program",
      status: "CANCELLED",
      startsAt: past,
      campusId: campus.id,
      sessionStatus: "CLOSED",
      windowStart: new Date(past.getTime() - 60 * 60 * 1000),
      windowEnd: past,
    });
    const futureSession = await createProgram({
      title: "QA future KPI program",
      status: "SCHEDULED",
      startsAt: future,
      campusId: campus.id,
      sessionStatus: "CLOSED",
      windowStart: future,
      windowEnd: future,
    });
    const openSession = await createProgram({
      title: "QA open KPI program",
      status: "SCHEDULED",
      startsAt: past,
      campusId: campus.id,
      sessionStatus: "OPEN",
      windowStart: new Date(past.getTime() - 60 * 60 * 1000),
      windowEnd: future,
    });

    await prisma.attendanceRecord.create({
      data: {
        sessionId: eligible.attendanceSessions[0]!.id,
        userId: user.id,
        status: "PRESENT",
        markedVia: "MANUAL",
      },
    });
    // Records attached to sessions that must not enter the denominator.
    await prisma.attendanceRecord.createMany({
      data: [cancelled, futureSession, openSession].map((program) => ({
        sessionId: program.attendanceSessions[0]!.id,
        userId: user.id,
        status: "PRESENT" as const,
        markedVia: "MANUAL",
      })),
    });

    const kpi = await getAttendanceKpi(user.id, { campusId: campus.id, programId: eligible.id });
    expect(kpi).toEqual({ percentage: 100, attended: 1, eligible: 1, exempted: 0 });

    for (const excluded of [cancelled, futureSession, openSession]) {
      const result = await getAttendanceKpi(user.id, { campusId: campus.id, programId: excluded.id });
      expect(result).toEqual({ percentage: null, attended: 0, eligible: 0, exempted: 0 });
    }
  }, 90_000);
});
