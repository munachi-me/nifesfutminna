/**
 * Pure attendance business rules (spec 8.3). Static QR: one token per
 * session, valid for the configured window, no rotation. Geolocation is
 * NOT approved and must never be introduced here.
 */
export type SessionStatus = "OPEN" | "CLOSED" | "EXPIRED";

export interface SessionState {
  status: SessionStatus;
  windowStart: Date;
  windowEnd: Date;
}

export type CheckInResult =
  | { allowed: true }
  | { allowed: false; reason: "SESSION_CLOSED" | "SESSION_EXPIRED" | "OUTSIDE_WINDOW" | "DUPLICATE_CHECKIN" | "NOT_OPEN" };

export function checkInAllowed(
  session: SessionState,
  now: Date,
  alreadyCheckedIn: boolean,
): CheckInResult {
  if (alreadyCheckedIn) return { allowed: false, reason: "DUPLICATE_CHECKIN" };
  if (session.status === "CLOSED") return { allowed: false, reason: "SESSION_CLOSED" };
  if (session.status === "EXPIRED") return { allowed: false, reason: "SESSION_EXPIRED" };
  if (session.status !== "OPEN") return { allowed: false, reason: "NOT_OPEN" };
  if (now < session.windowStart) return { allowed: false, reason: "OUTSIDE_WINDOW" };
  if (now > session.windowEnd) return { allowed: false, reason: "OUTSIDE_WINDOW" };
  return { allowed: true };
}

/** A session auto-expires when its window ends; closure is an explicit officer action. */
export function effectiveStatus(session: SessionState, now: Date): SessionStatus {
  if (session.status === "OPEN" && now > session.windowEnd) return "EXPIRED";
  return session.status;
}

export interface CorrectionInput {
  beforeStatus: string;
  afterStatus: string;
  reason?: string;
  actorHasPermission: boolean;
}

export interface CorrectionAudit {
  beforeStatus: string;
  afterStatus: string;
  reason: string;
  actorId: string;
  timestamp: Date;
}

export type CorrectionResult =
  | { ok: true; audit: CorrectionAudit }
  | { ok: false; reason: "NO_PERMISSION" | "REASON_REQUIRED" | "NO_CHANGE" };

/** Corrections require authorized roles, a reason, and preserve before/after values. */
export function buildCorrection(
  input: CorrectionInput,
  actorId: string,
  now: Date = new Date(),
): CorrectionResult {
  if (!input.actorHasPermission) return { ok: false, reason: "NO_PERMISSION" };
  if (!input.reason || input.reason.trim().length === 0) return { ok: false, reason: "REASON_REQUIRED" };
  if (input.beforeStatus === input.afterStatus) return { ok: false, reason: "NO_CHANGE" };
  return {
    ok: true,
    audit: {
      beforeStatus: input.beforeStatus,
      afterStatus: input.afterStatus,
      reason: input.reason.trim(),
      actorId,
      timestamp: now,
    },
  };
}
