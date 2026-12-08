import { prisma } from "@/lib/db/client";
import { can, programScope, type Actor } from "@/lib/rbac/authorize";

export interface FollowUpMember {
  id: string;
  name: string;
  academicLevel: string | null;
  gender: string | null;
  campus: string | null;
  unit: string | null;
  family: string | null;
  consecutiveAbsences: number;
  lastAttendedAt: Date | null;
}

export function consecutiveAbsences(sessionIdsNewestFirst: string[], attended: Set<string>): number {
  let count = 0;
  for (const sessionId of sessionIdsNewestFirst) {
    if (attended.has(sessionId)) break;
    count += 1;
  }
  return count;
}

export async function getSessionFollowUp(actor: Actor, sessionId: string) {
  const session = await prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    include: { program: { include: { unit: true, family: true, dcgGroup: true } } },
  });
  if (!session) return { ok: false as const, reason: "NOT_FOUND" };

  const scope = programScope(session.program);
  if (!can(actor, "attendance:manage", scope) && !can(actor, "attendance:mark", scope)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }

  const program = session.program;
  const users = await prisma.user.findMany({
    where: {
      status: "ACTIVE",
      ...(program.scope === "CAMPUS"
        ? { campusId: program.campusId ?? "none" }
        : program.scope === "UNIT"
          ? { unitMemberships: { some: { unitId: program.unitId ?? "none", status: "ACTIVE" } } }
          : program.scope === "FAMILY"
            ? { familyMemberships: { some: { familyId: program.familyId ?? "none", status: "ACTIVE" } } }
            : { dcgMemberships: { some: { dcgGroupId: program.dcgGroupId ?? "none", status: "ACTIVE" } } }),
    },
    select: {
      id: true,
      name: true,
      academicLevel: true,
      gender: true,
      campus: { select: { name: true } },
      unitMemberships: { where: { status: "ACTIVE" }, select: { unit: { select: { name: true } } } },
      familyMemberships: { where: { status: "ACTIVE" }, select: { family: { select: { identity: { select: { name: true } } } } } },
    },
    orderBy: { name: "asc" },
  });

  const recentSessions = await prisma.attendanceSession.findMany({
    where: { programId: program.id, windowStart: { lte: new Date() } },
    orderBy: { windowStart: "desc" },
    take: 6,
    select: { id: true },
  });
  const sessionIds = recentSessions.map((row) => row.id);
  const records = await prisma.attendanceRecord.findMany({
    where: { sessionId: { in: sessionIds } },
    select: { sessionId: true, userId: true, status: true, createdAt: true },
  });

  const byUser = new Map<string, { attended: Set<string>; lastAttendedAt: Date | null }>();
  for (const record of records) {
    const entry = byUser.get(record.userId) ?? { attended: new Set<string>(), lastAttendedAt: null };
    if (record.status === "PRESENT" || record.status === "EXCUSED") {
      entry.attended.add(record.sessionId);
      if (!entry.lastAttendedAt || record.createdAt > entry.lastAttendedAt) entry.lastAttendedAt = record.createdAt;
    }
    byUser.set(record.userId, entry);
  }

  const absent: FollowUpMember[] = [];
  for (const user of users) {
    const entry = byUser.get(user.id);
    if (entry?.attended.has(session.id)) continue;
    absent.push({
      id: user.id,
      name: user.name,
      academicLevel: user.academicLevel,
      gender: user.gender,
      campus: user.campus?.name ?? null,
      unit: user.unitMemberships[0]?.unit.name ?? null,
      family: user.familyMemberships[0]?.family.identity.name ?? null,
      consecutiveAbsences: consecutiveAbsences(sessionIds, entry?.attended ?? new Set()),
      lastAttendedAt: entry?.lastAttendedAt ?? null,
    });
  }
  absent.sort((a, b) => b.consecutiveAbsences - a.consecutiveAbsences || a.name.localeCompare(b.name));

  return {
    ok: true as const,
    session: {
      id: session.id,
      title: session.title ?? session.program.title,
      startsAt: session.program.startsAt,
      programId: program.id,
      programTitle: program.title,
      scope: program.scope,
    },
    eligible: users.length,
    checkedIn: users.length - absent.length,
    absent,
  };
}
