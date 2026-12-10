/**
 * Pure attendance rules. One static QR token per session; no rotation.
 * Geolocation is not approved and must never be introduced here.
 */
export type SessionStatus = "OPEN" | "CLOSED" | "EXPIRED";

/** Programs in these states may create sessions and accept attendance. */
const ATTENDANCE_PROGRAM_STATUSES = new Set(["SCHEDULED", "ONGOING"]);

export function programAcceptsAttendance(status: string): boolean {
  return ATTENDANCE_PROGRAM_STATUSES.has(status);
}

/** Members only see attendance they were actually marked present for. */
export const MEMBER_VISIBLE_ATTENDANCE_STATUS = "PRESENT" as const;

export function memberAttendanceWhere(userId: string) {
  return { userId, status: MEMBER_VISIBLE_ATTENDANCE_STATUS };
}

export interface SessionState {
  status: SessionStatus;
  windowStart: Date;
  windowEnd: Date;
}

export type CheckInResult =
  | { allowed: true }
  | {
      allowed: false;
      reason:
        | "SESSION_CLOSED"
        | "SESSION_EXPIRED"
        | "OUTSIDE_WINDOW"
        | "DUPLICATE_CHECKIN"
        | "NOT_OPEN"
        | "NOT_ELIGIBLE"
        | "RATE_LIMITED";
    };

export function checkInAllowed(
  session: SessionState,
  now: Date,
  alreadyCheckedIn: boolean,
  eligible = true,
  recentAttempts = 0,
): CheckInResult {
  if (alreadyCheckedIn) return { allowed: false, reason: "DUPLICATE_CHECKIN" };
  if (session.status === "CLOSED") return { allowed: false, reason: "SESSION_CLOSED" };
  if (session.status === "EXPIRED") return { allowed: false, reason: "SESSION_EXPIRED" };
  if (session.status !== "OPEN") return { allowed: false, reason: "NOT_OPEN" };
  if (now < session.windowStart || now > session.windowEnd) return { allowed: false, reason: "OUTSIDE_WINDOW" };
  if (!eligible) return { allowed: false, reason: "NOT_ELIGIBLE" };
  if (recentAttempts >= MAX_ATTEMPTS_PER_MINUTE) return { allowed: false, reason: "RATE_LIMITED" };
  return { allowed: true };
}

/**
 * Authorized manual marking is an officer action, not a member self-check-in.
 * It must still target an open session, but it is not blocked by the event
 * clock: officers often reconcile a register after the window has closed.
 */
export function manualMarkAllowed(
  session: Pick<SessionState, "status">,
  alreadyCheckedIn: boolean,
  eligible = true,
): CheckInResult {
  if (alreadyCheckedIn) return { allowed: false, reason: "DUPLICATE_CHECKIN" };
  if (session.status === "CLOSED") return { allowed: false, reason: "SESSION_CLOSED" };
  if (session.status === "EXPIRED") return { allowed: false, reason: "SESSION_EXPIRED" };
  if (session.status !== "OPEN") return { allowed: false, reason: "NOT_OPEN" };
  if (!eligible) return { allowed: false, reason: "NOT_ELIGIBLE" };
  return { allowed: true };
}

/** A session auto-expires when its window ends; closure is an explicit officer action. */
export function effectiveStatus(session: SessionState, now: Date): SessionStatus {
  if (session.status === "OPEN" && now > session.windowEnd) return "EXPIRED";
  return session.status;
}

export const MAX_ATTEMPTS_PER_MINUTE = 5;

/** Shared-IP anomaly threshold. Alerts, never blocks by itself. */
export const SHARED_IP_DISTINCT_USER_THRESHOLD = 5;

export function isSharedIpAnomaly(distinctUsersOnIp: number): boolean {
  return distinctUsersOnIp >= SHARED_IP_DISTINCT_USER_THRESHOLD;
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
  actorId: string | null;
  timestamp: Date;
}

export type CorrectionResult =
  | { ok: true; audit: CorrectionAudit }
  | { ok: false; reason: "NO_PERMISSION" | "REASON_REQUIRED" | "NO_CHANGE" | "INVALID_STATUS" };

const CORRECTION_STATUSES = new Set(["PRESENT", "ABSENT", "EXCUSED"]);

export function buildCorrection(
  input: CorrectionInput,
  actorId: string | null,
  now: Date = new Date(),
): CorrectionResult {
  if (!input.actorHasPermission) return { ok: false, reason: "NO_PERMISSION" };
  if (!input.reason || input.reason.trim().length === 0) return { ok: false, reason: "REASON_REQUIRED" };
  if (!CORRECTION_STATUSES.has(input.afterStatus)) return { ok: false, reason: "INVALID_STATUS" };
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


/** User-facing attendance failures. Keep technical reason codes out of the UI. */
export const ATTENDANCE_ERROR_MESSAGES: Record<string, string> = {
  INVALID_WINDOW: "The attendance window is invalid. Set an end time after the start time.",
  OUTSIDE_WINDOW: "Check-in is only available during the event window.",
  SESSION_CLOSED: "This attendance session has been closed.",
  SESSION_EXPIRED: "This attendance window has expired.",
  DUPLICATE_CHECKIN: "You have already checked in for this event.",
  NOT_OPEN: "This attendance session is not open.",
  NOT_ELIGIBLE: "You are not eligible to check in for this event.",
  RATE_LIMITED: "Too many check-in attempts. Wait a minute and try again.",
  INVALID_TOKEN: "That event code is not valid.",
  SESSION_NOT_FOUND: "That attendance session no longer exists.",
  FORBIDDEN: "You do not have permission to manage this attendance session.",
  NOT_FOUND: "That attendance record no longer exists.",
  PROGRAM_NOT_ACTIVE: "This program is cancelled, postponed or not yet open for attendance.",
  SESSION_ALREADY_OPEN: "This program already has an open attendance session.",
};

export function attendanceErrorMessage(reason: string | null | undefined): string {
  if (!reason) return "The attendance action could not be completed.";
  const normalized = reason === "OUTPUT_WINDOW" ? "OUTSIDE_WINDOW" : reason;
  return ATTENDANCE_ERROR_MESSAGES[normalized] ?? "The attendance action could not be completed. Please try again.";
}
