import { prisma } from "@/lib/db/client";
import { countProgramAudience } from "@/modules/programs/program-audience.service";
import {
  emptyStatusCounts,
  summarizeAttendance,
  type AttendanceSummary,
} from "./attendance-summary";

export interface ProgramAttendanceSummary extends AttendanceSummary {
  sessions: number;
  eligibleParticipants: number;
}

export async function getProgramAttendanceSummary(programId: string): Promise<ProgramAttendanceSummary | null> {
  const program = await prisma.program.findUnique({
    where: { id: programId },
    select: {
      id: true,
      scope: true,
      campusId: true,
      unitId: true,
      familyId: true,
      dcgGroupId: true,
      _count: { select: { attendanceSessions: true } },
    },
  });
  if (!program) return null;

  const [eligibleParticipants, grouped] = await Promise.all([
    countProgramAudience(program),
    prisma.attendanceRecord.groupBy({
      by: ["status"],
      where: { session: { programId } },
      _count: true,
    }),
  ]);

  const counts = emptyStatusCounts();
  for (const row of grouped) {
    if (row.status === "PRESENT") counts.PRESENT = row._count;
    else if (row.status === "ABSENT") counts.ABSENT = row._count;
    else if (row.status === "EXCUSED") counts.EXCUSED = row._count;
  }

  const sessions = program._count.attendanceSessions;
  return {
    ...summarizeAttendance(eligibleParticipants * sessions, counts),
    sessions,
    eligibleParticipants,
  };
}
