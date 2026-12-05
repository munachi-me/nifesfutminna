import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { checkInAllowed, buildCorrection, effectiveStatus } from "./attendance.rules";
import type { Actor } from "@/lib/rbac/authorize";
import { can } from "@/lib/rbac/authorize";
import { randomBytes } from "node:crypto";

/** Officers create a session with ONE static QR token valid for the window. */
export async function openSession(params: {
  actor: Actor;
  programId: string;
  windowStart: Date;
  windowEnd: Date;
  title?: string;
}): Promise<{ sessionId: string; token: string }> {
  if (!can(params.actor, "attendance:manage", {})) throw new Error("FORBIDDEN");
  if (params.windowEnd <= params.windowStart) throw new Error("INVALID_WINDOW");
  const token = randomBytes(24).toString("base64url");
  const session = await prisma.attendanceSession.create({
    data: {
      programId: params.programId,
      title: params.title,
      windowStart: params.windowStart,
      windowEnd: params.windowEnd,
      openedById: params.actor.id,
      qrToken: { create: { token } },
    },
  });
  await recordAudit({ actorId: params.actor.id, action: "attendance.session.open", entityType: "AttendanceSession", entityId: session.id });
  return { sessionId: session.id, token };
}

export async function closeSession(actor: Actor, sessionId: string): Promise<void> {
  if (!can(actor, "attendance:manage", {})) throw new Error("FORBIDDEN");
  await prisma.attendanceSession.update({
    where: { id: sessionId },
    data: { status: "CLOSED", closedById: actor.id, closedAt: new Date() },
  });
  await recordAudit({ actorId: actor.id, action: "attendance.session.close", entityType: "AttendanceSession", entityId: sessionId });
}

export async function checkInByToken(params: {
  actor: Actor;
  token: string;
  now?: Date;
}): Promise<{ ok: true; recordId: string } | { ok: false; reason: string }> {
  const now = params.now ?? new Date();
  const session = await prisma.attendanceSession.findFirst({
    where: { qrToken: { token: params.token } },
    include: { records: { where: { userId: params.actor.id } } },
  });
  if (!session) return { ok: false, reason: "INVALID_TOKEN" };

  const eff = effectiveStatus(
    { status: session.status as "OPEN" | "CLOSED" | "EXPIRED", windowStart: session.windowStart, windowEnd: session.windowEnd },
    now,
  );
  const result = checkInAllowed(
    { status: eff, windowStart: session.windowStart, windowEnd: session.windowEnd },
    now,
    session.records.length > 0,
  );
  if (!result.allowed) return { ok: false, reason: result.reason };

  const record = await prisma.attendanceRecord.create({
    data: { sessionId: session.id, userId: params.actor.id, markedVia: "QR" },
  });
  return { ok: true, recordId: record.id };
}

/** Manual marking by authorized officers (fallback). */
export async function markManually(params: { actor: Actor; sessionId: string; userId: string }): Promise<{ ok: boolean; reason?: string }> {
  if (!can(params.actor, "attendance:mark", {})) return { ok: false, reason: "FORBIDDEN" };
  const session = await prisma.attendanceSession.findUnique({
    where: { id: params.sessionId },
    include: { records: { where: { userId: params.userId } } },
  });
  if (!session) return { ok: false, reason: "SESSION_NOT_FOUND" };
  const eff = effectiveStatus(
    { status: session.status as "OPEN" | "CLOSED" | "EXPIRED", windowStart: session.windowStart, windowEnd: session.windowEnd },
    new Date(),
  );
  const result = checkInAllowed({ status: eff, windowStart: session.windowStart, windowEnd: session.windowEnd }, new Date(), session.records.length > 0);
  if (!result.allowed) return { ok: false, reason: result.reason };
  await prisma.attendanceRecord.create({
    data: { sessionId: session.id, userId: params.userId, markedVia: "MANUAL", markedById: params.actor.id },
  });
  return { ok: true };
}

/** Corrections restricted to authorized roles; before/after + reason always recorded. */
export async function correctRecord(params: { actor: Actor; recordId: string; newStatus: string; reason: string }) {
  if (!can(params.actor, "attendance:correct", {})) {
    return { ok: false as const, reason: "NO_PERMISSION" };
  }
  const record = await prisma.attendanceRecord.findUnique({ where: { id: params.recordId } });
  if (!record) return { ok: false as const, reason: "NOT_FOUND" };
  const before = record.markedVia === "QR" || record.markedVia === "MANUAL" ? "PRESENT" : "UNKNOWN";
  const result = buildCorrection(
    { beforeStatus: before, afterStatus: params.newStatus, reason: params.reason, actorHasPermission: true },
    params.actor.id,
  );
  if (!result.ok) return result;

  await prisma.attendanceCorrection.create({
    data: {
      recordId: record.id,
      sessionId: record.sessionId,
      beforeStatus: result.audit.beforeStatus,
      afterStatus: result.audit.afterStatus,
      reason: result.audit.reason,
      actorId: params.actor.id,
    },
  });
  await recordAudit({
    actorId: params.actor.id,
    action: "attendance.correct",
    entityType: "AttendanceRecord",
    entityId: record.id,
    before: { status: result.audit.beforeStatus },
    after: { status: result.audit.afterStatus },
    reason: params.reason,
  });
  return { ok: true as const };
}
