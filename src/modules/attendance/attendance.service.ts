import { createHash, randomBytes } from "node:crypto";
import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can, programScope, type Actor, type ResourceScope } from "@/lib/rbac/authorize";
import { isEligibleForAttendance } from "@/modules/programs/programs.service";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import {
  buildCorrection,
  checkInAllowed,
  effectiveStatus,
  manualMarkAllowed,
  isSharedIpAnomaly,
  programAcceptsAttendance,
  type SessionStatus,
} from "./attendance.rules";

function hash(value: string | null | undefined): string | null {
  if (!value) return null;
  return createHash("sha256").update(value).digest("hex").slice(0, 64);
}

async function sessionProgram(sessionId: string) {
  return prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    include: { program: { include: { unit: true, family: true, dcgGroup: true } }, programSession: true, qrToken: true },
  });
}

function canManageAttendance(actor: Actor, scope: ResourceScope, scopeType: string): boolean {
  if (can(actor, "attendance:manage", scope)) return true;
  if (scopeType === "DCG") {
    return can(actor, "dcg:manage", { campusId: scope.campusId }) || can(actor, "dcg:cell.manage", scope);
  }
  return false;
}

export async function openSession(params: {
  actor: Actor;
  programId: string;
  programSessionId?: string;
  campusId?: string;
  windowStart: Date;
  windowEnd: Date;
  title?: string;
}): Promise<{ ok: true; sessionId: string; token: string } | { ok: false; reason: string }> {
  if (Number.isNaN(params.windowStart.getTime()) || Number.isNaN(params.windowEnd.getTime())) {
    return { ok: false, reason: "INVALID_WINDOW" };
  }
  if (params.windowEnd <= params.windowStart) return { ok: false, reason: "INVALID_WINDOW" };
  const program = await prisma.program.findUnique({
    where: { id: params.programId },
    include: { unit: true, family: true, dcgGroup: true, sessions: true },
  });
  if (!program) return { ok: false, reason: "PROGRAM_NOT_FOUND" };
  if (!programAcceptsAttendance(program.status)) return { ok: false, reason: "PROGRAM_NOT_ACTIVE" };
  if (!program.attendanceEnabled) return { ok: false, reason: "ATTENDANCE_DISABLED" };
  const scope = programScope(program);
  if (!canManageAttendance(params.actor, scope, program.scope)) return { ok: false, reason: "FORBIDDEN" };

  const programSession = params.programSessionId
    ? program.sessions.find((session) => session.id === params.programSessionId)
    : program.sessions.length === 1
      ? program.sessions[0]
      : undefined;
  if (params.programSessionId && !programSession) return { ok: false, reason: "PROGRAM_SESSION_NOT_FOUND" };
  if (!programSession && program.sessions.length > 1) return { ok: false, reason: "PROGRAM_SESSION_REQUIRED" };
  if (programSession && !programSession.attendanceEnabled) return { ok: false, reason: "ATTENDANCE_DISABLED" };
  const campusId = programSession?.campusId ?? program.campusId ?? params.campusId ?? null;

  const token = randomBytes(24).toString("base64url");
  let session: { id: string } | null = null;
  try {
    session = await prisma.$transaction(async (tx) => {
      const active = await tx.attendanceSession.findFirst({
        where: programSession
          ? { programSessionId: programSession.id, status: "OPEN" }
          : { programId: params.programId, programSessionId: null, status: "OPEN" },
        select: { id: true },
      });
      if (active) return null;
      return tx.attendanceSession.create({
        data: {
          programId: params.programId,
          programSessionId: programSession?.id ?? null,
          campusId,
          title: params.title ?? programSession?.title ?? null,
          windowStart: params.windowStart,
          windowEnd: params.windowEnd,
          openedById: actorUserId(params.actor),
          qrToken: { create: { token } },
        },
        select: { id: true },
      });
    });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      return { ok: false, reason: "SESSION_ALREADY_OPEN" };
    }
    throw error;
  }
  if (!session) return { ok: false, reason: "SESSION_ALREADY_OPEN" };
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "attendance.session.open",
    entityType: "AttendanceSession",
    entityId: session.id,
    after: { programId: params.programId, windowStart: params.windowStart, windowEnd: params.windowEnd },
  });
  return { ok: true, sessionId: session.id, token };
}

export async function closeSession(actor: Actor, sessionId: string) {
  const session = await sessionProgram(sessionId);
  if (!session) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = programScope(session.program);
  if (!canManageAttendance(actor, scope, session.program.scope)) return { ok: false as const, reason: "FORBIDDEN" };
  await prisma.attendanceSession.update({
    where: { id: sessionId },
    data: { status: "CLOSED", closedById: actorUserId(actor), closedAt: new Date() },
  });
  await recordAudit({ ...actorAuditFields(actor), action: "attendance.session.close", entityType: "AttendanceSession", entityId: sessionId });
  return { ok: true as const };
}

export async function reopenSession(actor: Actor, sessionId: string) {
  const session = await sessionProgram(sessionId);
  if (!session) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = programScope(session.program);
  if (!canManageAttendance(actor, scope, session.program.scope)) return { ok: false as const, reason: "FORBIDDEN" };
  if (session.status === "OPEN") return { ok: false as const, reason: "ALREADY_OPEN" };
  if (!programAcceptsAttendance(session.program.status)) return { ok: false as const, reason: "PROGRAM_NOT_ACTIVE" };
  const otherOpen = await prisma.attendanceSession.findFirst({
    where: { programId: session.programId, status: "OPEN", id: { not: sessionId } },
    select: { id: true },
  });
  if (otherOpen) return { ok: false as const, reason: "SESSION_ALREADY_OPEN" };
  const minimumWindowEnd = new Date(Date.now() + 60 * 60_000);
  const windowEnd = session.windowEnd > minimumWindowEnd ? session.windowEnd : minimumWindowEnd;
  try {
    await prisma.attendanceSession.update({
      where: { id: sessionId },
      data: { status: "OPEN", closedById: null, closedAt: null, windowEnd },
    });
  } catch (error) {
    if (typeof error === "object" && error && "code" in error && error.code === "P2002") {
      return { ok: false as const, reason: "SESSION_ALREADY_OPEN" };
    }
    throw error;
  }
  await recordAudit({
    ...actorAuditFields(actor),
    action: "attendance.session.reopen",
    entityType: "AttendanceSession",
    entityId: sessionId,
    before: { status: session.status, windowEnd: session.windowEnd.toISOString() },
    after: { status: "OPEN", windowEnd: windowEnd.toISOString() },
  });
  return { ok: true as const };
}

export async function checkInByToken(params: {
  actor: Actor;
  token: string;
  now?: Date;
  ip?: string | null;
  userAgent?: string | null;
}): Promise<{ ok: true; recordId: string } | { ok: false; reason: string }> {
  const now = params.now ?? new Date();
  const session = await prisma.attendanceSession.findFirst({
    where: { qrToken: { token: params.token } },
    include: {
      program: true,
      records: { where: { userId: params.actor.id } },
    },
  });
  if (!session) {
    await prisma.attendanceCheckInAttempt.create({
      data: {
        success: false,
        reason: "INVALID_TOKEN",
        userId: params.actor.id,
        ipHash: hash(params.ip),
        userAgentHash: hash(params.userAgent),
      },
    });
    return { ok: false, reason: "INVALID_TOKEN" };
  }

  if (!programAcceptsAttendance(session.program.status)) {
    await prisma.attendanceCheckInAttempt.create({
      data: {
        sessionId: session.id,
        userId: params.actor.id,
        success: false,
        reason: "PROGRAM_NOT_ACTIVE",
        ipHash: hash(params.ip),
        userAgentHash: hash(params.userAgent),
      },
    });
    return { ok: false, reason: "PROGRAM_NOT_ACTIVE" };
  }
  const effective = effectiveStatus(
    {
      status: session.status as SessionStatus,
      windowStart: session.windowStart,
      windowEnd: session.windowEnd,
    },
    now,
  );
  const eligible = await isEligibleForAttendance(params.actor.id, session.program);
  const recentAttempts = await prisma.attendanceCheckInAttempt.count({
    where: {
      sessionId: session.id,
      userId: params.actor.id,
      createdAt: { gte: new Date(now.getTime() - 60_000) },
    },
  });
  const result = checkInAllowed(
    { status: effective, windowStart: session.windowStart, windowEnd: session.windowEnd },
    now,
    session.records.length > 0,
    eligible,
    recentAttempts,
  );
  if (!result.allowed) {
    await prisma.attendanceCheckInAttempt.create({
      data: {
        sessionId: session.id,
        userId: params.actor.id,
        success: false,
        reason: result.reason,
        ipHash: hash(params.ip),
        userAgentHash: hash(params.userAgent),
      },
    });
    return { ok: false, reason: result.reason };
  }

  let recordId: string;
  try {
    const record = await prisma.attendanceRecord.create({
      data: {
        sessionId: session.id,
        userId: params.actor.id,
        markedVia: "QR",
        ipHash: hash(params.ip),
        userAgentHash: hash(params.userAgent),
      },
    });
    recordId = record.id;
  } catch {
    // Unique constraint: duplicate check-in race.
    await prisma.attendanceCheckInAttempt.create({
      data: {
        sessionId: session.id,
        userId: params.actor.id,
        success: false,
        reason: "DUPLICATE_CHECKIN",
        ipHash: hash(params.ip),
        userAgentHash: hash(params.userAgent),
      },
    });
    return { ok: false, reason: "DUPLICATE_CHECKIN" };
  }

  await prisma.attendanceCheckInAttempt.create({
    data: {
      sessionId: session.id,
      userId: params.actor.id,
      success: true,
      ipHash: hash(params.ip),
      userAgentHash: hash(params.userAgent),
    },
  });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "attendance.checkin.qr",
    entityType: "AttendanceRecord",
    entityId: recordId,
    after: { sessionId: session.id, userId: params.actor.id },
  });

  await flagSharedIpAnomaly(session.id, hash(params.ip));
  return { ok: true, recordId };
}

async function flagSharedIpAnomaly(sessionId: string, ipHash: string | null): Promise<void> {
  if (!ipHash) return;
  const records = await prisma.attendanceRecord.findMany({
    where: { sessionId, ipHash },
    select: { userId: true },
  });
  const distinct = new Set(records.map((record) => record.userId)).size;
  if (!isSharedIpAnomaly(distinct)) return;
  const existing = await prisma.adminAlert.findFirst({
    where: { category: "ATTENDANCE_SHARED_IP", message: { contains: `${sessionId}:${ipHash}` } },
  });
  if (existing) return;
  await prisma.adminAlert.create({
    data: {
      category: "ATTENDANCE_SHARED_IP",
      message: `Shared-IP attendance anomaly for session ${sessionId}:${ipHash} (${distinct} distinct members).`,
    },
  });
}

export async function markManually(params: {
  actor: Actor;
  sessionId: string;
  userId: string;
}): Promise<{ ok: true } | { ok: false; reason: string }> {
  const session = await sessionProgram(params.sessionId);
  if (!session) return { ok: false, reason: "SESSION_NOT_FOUND" };
  const scope = programScope(session.program);
  if (!canManageAttendance(params.actor, scope, session.program.scope) || !can(params.actor, "attendance:mark", scope)) {
    return { ok: false, reason: "FORBIDDEN" };
  }
  if (!programAcceptsAttendance(session.program.status)) return { ok: false, reason: "PROGRAM_NOT_ACTIVE" };
  const eligible = await isEligibleForAttendance(params.userId, session.program);
  const existing = await prisma.attendanceRecord.findUnique({
    where: { sessionId_userId: { sessionId: session.id, userId: params.userId } },
  });
  const result = manualMarkAllowed(
    { status: session.status as SessionStatus },
    Boolean(existing),
    eligible,
  );
  if (!result.allowed) return { ok: false, reason: result.reason };
  const record = await prisma.attendanceRecord.create({
    data: { sessionId: session.id, userId: params.userId, markedVia: "MANUAL", markedById: actorUserId(params.actor) },
  });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "attendance.mark",
    entityType: "AttendanceRecord",
    entityId: record.id,
    after: { sessionId: session.id, userId: params.userId },
  });
  return { ok: true };
}

export async function correctRecord(params: {
  actor: Actor;
  recordId: string;
  newStatus: string;
  reason: string;
}) {
  const record = await prisma.attendanceRecord.findUnique({
    where: { id: params.recordId },
    include: { session: { include: { program: { include: { unit: true, family: true, dcgGroup: true } } } } },
  });
  if (!record) return { ok: false as const, reason: "NOT_FOUND" };
  const scope = programScope(record.session.program);
  if (!can(params.actor, "attendance:correct", scope)) return { ok: false as const, reason: "NO_PERMISSION" };

  const before = record.status;
  const result = buildCorrection(
    { beforeStatus: before, afterStatus: params.newStatus, reason: params.reason, actorHasPermission: true },
    actorUserId(params.actor),
  );
  if (!result.ok) return result;

  await prisma.$transaction(async (tx) => {
    await tx.attendanceRecord.update({
      where: { id: record.id },
      data: { status: result.audit.afterStatus as "PRESENT" | "ABSENT" | "EXCUSED" },
    });
    await tx.attendanceCorrection.create({
      data: {
        recordId: record.id,
        sessionId: record.sessionId,
        beforeStatus: result.audit.beforeStatus,
        afterStatus: result.audit.afterStatus,
        reason: result.audit.reason,
        actorId: actorUserId(params.actor),
      },
    });
  });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "attendance.correct",
    entityType: "AttendanceRecord",
    entityId: record.id,
    before: { status: result.audit.beforeStatus },
    after: { status: result.audit.afterStatus },
    reason: params.reason,
  });
  return { ok: true as const };
}

/** Static QR content: the token does not change during the event. */
export function checkInUrl(token: string): string {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  return `${base.replace(/\/$/, "")}/attendance/check-in?token=${encodeURIComponent(token)}`;
}

export async function listSessionsForActor(actor: Actor, options: { campusId?: string | null } = {}) {
  const campusFilter = options.campusId
    ? {
        OR: [
          { campusId: options.campusId },
          {
            program: {
              OR: [
                { campusId: options.campusId },
                { unit: { campusId: options.campusId } },
                { family: { campusId: options.campusId } },
                { dcgGroup: { campusId: options.campusId } },
              ],
            },
          },
        ],
      }
    : {};
  if (can(actor, "attendance:manage", {})) {
    return prisma.attendanceSession.findMany({
      where: campusFilter,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: {
        campus: { select: { key: true } },
        programSession: { include: { campus: { select: { key: true } } } },
        program: {
          include: {
            campus: { select: { key: true } },
            unit: { select: { campus: { select: { key: true } } } },
            family: { select: { campus: { select: { key: true } } } },
          },
        },
        _count: { select: { records: true, corrections: true } },
      },
    });
  }
  const campusIds = actor.assignments
    .filter((a) => a.scopeType === "CAMPUS" && a.campusId && a.permissions.includes("attendance:manage"))
    .map((a) => a.campusId as string);
  const unitIds = actor.assignments
    .filter((a) => a.scopeType === "UNIT" && a.unitId && a.permissions.includes("attendance:manage"))
    .map((a) => a.unitId as string);
  const familyIds = actor.assignments
    .filter((a) => a.scopeType === "FAMILY" && a.familyId && a.permissions.includes("attendance:manage"))
    .map((a) => a.familyId as string);
  return prisma.attendanceSession.findMany({
    where: {
      AND: [
        {
          program: {
            OR: [
              { campusId: { in: campusIds } },
              { unitId: { in: unitIds } },
              { familyId: { in: familyIds } },
            ],
          },
        },
        campusFilter,
      ],
    },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: {
      campus: { select: { key: true } },
      programSession: { include: { campus: { select: { key: true } } } },
      program: {
        include: {
          campus: { select: { key: true } },
          unit: { select: { campus: { select: { key: true } } } },
          family: { select: { campus: { select: { key: true } } } },
        },
      },
      _count: { select: { records: true, corrections: true } },
    },
  });
}
