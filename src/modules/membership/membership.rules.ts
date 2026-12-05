import type { ApplicationStatus } from "../workflow-status";

export type MembershipDecision = "APPROVED" | "REJECTED" | "WITHDRAWN";

export function canTransitionApplication(current: ApplicationStatus, decision: MembershipDecision): boolean {
  if (current !== "PENDING") return false;
  return decision === "APPROVED" || decision === "REJECTED" || decision === "WITHDRAWN";
}

/** Members may belong to multiple units. */
export function multipleUnitMembershipsAllowed(): boolean {
  return true;
}

/** A member belongs to the family of their cohort. */
export function familyMatchesCohort(familyLevel: string, memberLevel: string | null | undefined): boolean {
  return Boolean(memberLevel) && familyLevel === memberLevel;
}

/** Family reassignment is an authorized administrative process, never self-service. */
export function canSelfReassignFamily(): boolean {
  return false;
}

/** A member has at most one active family membership. */
export function oneFamilyAtATime(): boolean {
  return true;
}

/** Pending or rejected unit applications never affect general membership. */
export function unitDecisionAffectsGeneralMembership(): boolean {
  return false;
}
