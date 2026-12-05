/**
 * Pure student-verification rules (spec 4.3-4.6). Authorization itself is
 * enforced by src/lib/rbac/authorize.ts; these rules validate transitions.
 */
export type CaseStatus = "PENDING" | "APPROVED" | "REJECTED" | "APPEALED";

export interface VerificationCaseState {
  status: CaseStatus;
  resubmissionCount: number;
  flaggedForReview: boolean;
}

export type DecisionResult =
  | { ok: true; status: CaseStatus; reason?: string }
  | { ok: false; reason: "NOT_PENDING" | "REASON_REQUIRED_ON_REJECT" };

export function decideCase(
  c: VerificationCaseState,
  decision: "APPROVED" | "REJECTED",
  reason?: string,
): DecisionResult {
  if (c.status !== "PENDING" && c.status !== "APPEALED") return { ok: false, reason: "NOT_PENDING" };
  if (decision === "REJECTED" && (!reason || reason.trim().length === 0)) {
    return { ok: false, reason: "REASON_REQUIRED_ON_REJECT" };
  }
  return { ok: true, status: decision, reason: decision === "REJECTED" ? reason : undefined };
}

/** Rejected students may correct details and resubmit; repeated attempts get flagged. */
export function resubmitCase(c: VerificationCaseState): { ok: boolean; flagged: boolean; reason?: string } {
  if (c.status !== "REJECTED" && c.status !== "APPEALED") {
    return { ok: false, flagged: c.flaggedForReview, reason: "ONLY_REJECTED_CAN_RESUBMIT" };
  }
  const count = c.resubmissionCount + 1;
  return { ok: true, flagged: count >= 3 };
}

export function appealCase(c: VerificationCaseState): { ok: boolean; reason?: string } {
  if (c.status !== "REJECTED") return { ok: false, reason: "ONLY_REJECTED_CAN_APPEAL" };
  return { ok: true };
}

/** Academic level changes never alter family identity (spec 4.6). */
export function levelChangeKeepsFamily<TFamily>(family: TFamily): TFamily {
  return family;
}
