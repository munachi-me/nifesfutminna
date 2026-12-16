import type { PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/client";

export interface AttendanceKpi {
  /** Null means the member had no eligible, finalized sessions. */
  percentage: number | null;
  attended: number;
  eligible: number;
  exempted: number;
}

export interface AttendanceKpiFilters {
  campusId?: string;
  programId?: string;
  unitId?: string;
  familyId?: string;
  from?: Date;
  to?: Date;
}

export interface KpiUser {
  id: string;
  status: string;
  campusId: string | null;
  unitMemberships: { unitId: string }[];
  familyMemberships: { familyId: string }[];
  dcgMemberships: { dcgGroupId: string; status?: string }[];
}

export interface KpiSession {
  id: string;
  campusId?: string | null;
  program: {
    scope: string;
    campusId: string | null;
    unitId: string | null;
    familyId: string | null;
    dcgGroupId: string | null;
    unit: { campusId: string } | null;
    family: { campusId: string } | null;
    dcgGroup: { campusId: string } | null;
  };
}

export interface KpiRecord {
  sessionId: string;
  userId: string;
  status: string;
}

export const EMPTY_ATTENDANCE_KPI: AttendanceKpi = { percentage: null, attended: 0, eligible: 0, exempted: 0 };

function programCampusId(program: KpiSession["program"]): string | null {
  return program.campusId ?? program.unit?.campusId ?? program.family?.campusId ?? program.dcgGroup?.campusId ?? null;
}

function eligibleForProgram(user: KpiUser, session: KpiSession): boolean {
  if (user.status !== "ACTIVE") return false;
  const program = session.program;
  switch (program.scope) {
    case "BOTH_CAMPUSES":
      return session.campusId ? user.campusId === session.campusId : true;
    case "CAMPUS":
      return Boolean(program.campusId) && user.campusId === program.campusId;
    case "UNIT":
      return Boolean(program.unitId) && user.unitMemberships.some((membership) => membership.unitId === program.unitId);
    case "FAMILY":
      return Boolean(program.familyId) && user.familyMemberships.some((membership) => membership.familyId === program.familyId);
    case "DCG":
      return Boolean(program.dcgGroupId) && user.dcgMemberships.some((membership) => membership.dcgGroupId === program.dcgGroupId && (!membership.status || membership.status === "ACTIVE"));
    default:
      return false;
  }
}

/**
 * Pure aggregation used by the database service and unit tests.
 * Attended = PRESENT. EXCUSED is an approved exemption and leaves the
 * denominator; ABSENT and unmarked sessions remain in the denominator.
 */
export function computeAttendanceKpis(
  users: KpiUser[],
  sessions: KpiSession[],
  records: KpiRecord[],
): Map<string, AttendanceKpi> {
  const recordByUserSession = new Map<string, string>();
  for (const record of records) recordByUserSession.set(`${record.userId}:${record.sessionId}`, record.status);

  const result = new Map<string, AttendanceKpi>();
  for (const user of users) {
    let attended = 0;
    let exempted = 0;
    let eligible = 0;
    for (const session of sessions) {
      if (!eligibleForProgram(user, session)) continue;
      const status = recordByUserSession.get(`${user.id}:${session.id}`);
      if (status === "EXCUSED") {
        exempted += 1;
        continue;
      }
      eligible += 1;
      if (status === "PRESENT") attended += 1;
    }
    result.set(user.id, {
      percentage: eligible > 0 ? Math.round((attended / eligible) * 100) : null,
      attended,
      eligible,
      exempted,
    });
  }
  return result;
}

/** Aggregate member KPIs without ever double-counting a session per member. */
export function aggregateAttendanceKpis(kpis: Iterable<AttendanceKpi>): AttendanceKpi {
  let attended = 0;
  let eligible = 0;
  let exempted = 0;
  for (const kpi of kpis) {
    attended += kpi.attended;
    eligible += kpi.eligible;
    exempted += kpi.exempted;
  }
  return {
    percentage: eligible > 0 ? Math.round((attended / eligible) * 100) : null,
    attended,
    eligible,
    exempted,
  };
}

export async function getAttendanceKpis(
  userIds: string[],
  filters: AttendanceKpiFilters = {},
  db: PrismaClient = prisma,
): Promise<Map<string, AttendanceKpi>> {
  const uniqueUserIds = [...new Set(userIds.filter(Boolean))];
  if (uniqueUserIds.length === 0) return new Map();

  const now = filters.to ?? new Date();
  const sessions = await db.attendanceSession.findMany({
    where: {
      OR: [
        { status: "CLOSED", windowEnd: { lte: now } },
        { status: "OPEN", windowEnd: { lte: now } },
      ],
      ...(filters.programId ? { programId: filters.programId } : {}),
      program: {
        status: { notIn: ["DRAFT", "CANCELLED", "POSTPONED"] },
        startsAt: {
          lte: filters.to ?? now,
          ...(filters.from ? { gte: filters.from } : {}),
        },
        ...(filters.unitId ? { unitId: filters.unitId } : {}),
        ...(filters.familyId ? { familyId: filters.familyId } : {}),
        ...(filters.campusId
          ? {
              OR: [
                { campusId: filters.campusId },
                { unit: { campusId: filters.campusId } },
                { family: { campusId: filters.campusId } },
                { dcgGroup: { campusId: filters.campusId } },
              ],
            }
          : {}),
      },
    },
    select: {
      id: true,
      campusId: true,
      program: {
        select: {
          scope: true,
          campusId: true,
          unitId: true,
          familyId: true,
          dcgGroupId: true,
          unit: { select: { campusId: true } },
          family: { select: { campusId: true } },
          dcgGroup: { select: { campusId: true } },
        },
      },
    },
  });
  if (sessions.length === 0) {
    return new Map(uniqueUserIds.map((id) => [id, { ...EMPTY_ATTENDANCE_KPI }]));
  }

  const [users, records] = await Promise.all([
    db.user.findMany({
      where: { id: { in: uniqueUserIds } },
      select: {
        id: true,
        status: true,
        campusId: true,
        unitMemberships: { where: { status: "ACTIVE" }, select: { unitId: true } },
        familyMemberships: { where: { status: "ACTIVE" }, select: { familyId: true } },
        dcgMemberships: { where: { status: "ACTIVE" }, select: { dcgGroupId: true } },
      },
    }),
    db.attendanceRecord.findMany({
      where: {
        sessionId: { in: sessions.map((session) => session.id) },
        userId: { in: uniqueUserIds },
      },
      select: { sessionId: true, userId: true, status: true },
    }),
  ]);

  const computed = computeAttendanceKpis(users, sessions, records);
  for (const id of uniqueUserIds) {
    if (!computed.has(id)) computed.set(id, { ...EMPTY_ATTENDANCE_KPI });
  }
  return computed;
}

export async function getAttendanceKpi(
  userId: string,
  filters: AttendanceKpiFilters = {},
  db: PrismaClient = prisma,
): Promise<AttendanceKpi> {
  const kpis = await getAttendanceKpis([userId], filters, db);
  return kpis.get(userId) ?? { ...EMPTY_ATTENDANCE_KPI };
}

/** Campus id for a program scope, used when filtering KPI reports. */
export function attendanceKpiCampusId(program: KpiSession["program"]): string | null {
  return programCampusId(program);
}
