/**
 * Pure unit/family membership and role-conflict rules (spec 5.2-5.5, 3.7).
 */
import type { ApplicationStatus } from "../workflow-status";

export type MembershipDecision = "APPROVED" | "REJECTED" | "WITHDRAWN";

export function canTransitionApplication(
  current: ApplicationStatus,
  decision: MembershipDecision,
): boolean {
  if (current !== "PENDING") return false;
  return decision === "APPROVED" || decision === "REJECTED" || decision === "WITHDRAWN";
}

/** Students may belong to multiple units; a rejected application affects nothing else. */
export function multipleUnitMembershipsAllowed(): boolean {
  return true;
}

export type HeldRoleType = "ZONAL_EXEC" | "CAMPUS_MAIN_EXEC" | "UNIT_EXEC" | "ORDINARY_MEMBER";

/**
 * A zonal/sub-zonal executive cannot simultaneously hold a campus main
 * executive or unit executive role, but may remain an ordinary member of a
 * family, unit, or DCG (spec 3.7).
 */
export function zonalRoleConflict(existing: readonly HeldRoleType[]): boolean {
  return existing.includes("CAMPUS_MAIN_EXEC") || existing.includes("UNIT_EXEC");
}

/** Family reassignment is a special administrative process, not self-service. */
export function canSelfReassignFamily(): boolean {
  return false;
}
