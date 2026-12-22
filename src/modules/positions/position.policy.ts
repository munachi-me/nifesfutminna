import {
  EXECUTIVE_CATEGORY,
  type ExecutiveCategory,
} from "./position.types";

export type PositionPolicyReason =
  | "MAIN_HOUSE_LIMIT"
  | "MAIN_HOUSE_UNIT_CONFLICT"
  | "UNIT_LIMIT"
  | "FORUM_HEAD_LIMIT"
  | "GENDER_MISMATCH"
  | "CAMPUS_MISMATCH"
  | "POSITION_OCCUPIED";

export interface PositionCandidate {
  category: ExecutiveCategory;
  title: string;
  campusId: string;
  unitId?: string | null;
  familyId?: string | null;
  countsAsMainHouse: boolean;
  isUnitHead: boolean;
  isUnitExco: boolean;
  isForumHead: boolean;
  isForumExco: boolean;
  isAssistantCord: boolean;
  genderEligibility?: "MALE" | "FEMALE" | null;
  sourceType?: string | null;
  sourceId?: string | null;
}

export interface ExistingPositionAssignment extends PositionCandidate {
  id: string;
}

export interface PositionPolicyInput {
  existing: readonly ExistingPositionAssignment[];
  proposed: PositionCandidate;
  member: { gender?: "MALE" | "FEMALE" | null; campusId?: string | null };
  ignoreAssignmentId?: string | null;
  ignoreSource?: { sourceType: string; sourceId: string | null } | null;
}

export interface PositionPolicyResult {
  ok: boolean;
  reason?: PositionPolicyReason;
  conflicts: ExistingPositionAssignment[];
}

function isSameSource(
  assignment: ExistingPositionAssignment,
  input: PositionPolicyInput,
): boolean {
  if (input.ignoreAssignmentId && assignment.id === input.ignoreAssignmentId) return true;
  const ignore = input.ignoreSource;
  return Boolean(
    ignore &&
      assignment.sourceType === ignore.sourceType &&
      (assignment.sourceId ?? null) === (ignore.sourceId ?? null),
  );
}

/**
 * Authoritative combination policy. The hierarchy is deliberately evaluated
 * across all active assignments, never against a displayed title.
 *
 * Forum/Family positions are flexible: they may coexist with a Main House or
 * Unit position. A Family Head remains one active Forum Head per member.
 */
export function validatePositionAssignment(input: PositionPolicyInput): PositionPolicyResult {
  const active = input.existing.filter((assignment) => !isSameSource(assignment, input));
  const unitPositions = active.filter(
    (assignment) =>
      assignment.category === EXECUTIVE_CATEGORY.UNIT_HEAD ||
      assignment.category === EXECUTIVE_CATEGORY.UNIT_EXCO,
  );
  const campusMainHouse = active.filter(
    (assignment) => assignment.countsAsMainHouse && !unitPositions.includes(assignment),
  );
  const forumHeads = active.filter((assignment) => assignment.category === EXECUTIVE_CATEGORY.FORUM_HEAD);

  if (input.proposed.genderEligibility && input.member.gender !== input.proposed.genderEligibility) {
    return { ok: false, reason: "GENDER_MISMATCH", conflicts: [] };
  }
  if (!input.member.campusId || input.member.campusId !== input.proposed.campusId) {
    return { ok: false, reason: "CAMPUS_MISMATCH", conflicts: [] };
  }

  const proposedIsUnit =
    input.proposed.category === EXECUTIVE_CATEGORY.UNIT_HEAD ||
    input.proposed.category === EXECUTIVE_CATEGORY.UNIT_EXCO;

  if (input.proposed.countsAsMainHouse && !proposedIsUnit) {
    if (campusMainHouse.length > 0) {
      return { ok: false, reason: "MAIN_HOUSE_LIMIT", conflicts: campusMainHouse };
    }
    if (unitPositions.length > 0) {
      return { ok: false, reason: "MAIN_HOUSE_UNIT_CONFLICT", conflicts: unitPositions };
    }
  }

  if (proposedIsUnit) {
    if (campusMainHouse.length > 0) {
      return { ok: false, reason: "MAIN_HOUSE_UNIT_CONFLICT", conflicts: campusMainHouse };
    }
    if (unitPositions.length > 0) {
      return { ok: false, reason: "UNIT_LIMIT", conflicts: unitPositions };
    }
  }

  if (input.proposed.category === EXECUTIVE_CATEGORY.FORUM_HEAD && forumHeads.length > 0) {
    return { ok: false, reason: "FORUM_HEAD_LIMIT", conflicts: forumHeads };
  }

  return { ok: true, conflicts: [] };
}
