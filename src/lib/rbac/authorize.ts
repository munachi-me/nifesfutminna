import type { PermissionKey, RoleAssignmentLike, TagLike } from "./permissions";
import { isGenderScopedPermission } from "./permissions";

export interface ResourceScope {
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
  dcgGroupId?: string | null;
  /** Gender of the record being read or changed. Required by gender cords. */
  subjectGender?: "MALE" | "FEMALE" | null;
}

export interface Actor {
  id: string;
  status: "ACTIVE" | "SUSPENDED" | "GRADUATED" | "DEACTIVATED";
  gender?: "MALE" | "FEMALE" | null;
  campusId?: string | null;
  assignments: readonly RoleAssignmentLike[];
  /** Identification only. Never consulted by can(). */
  tags?: readonly TagLike[];
}

/**
 * Server-side authorization check. Hiding UI controls is NOT authorization;
 * every protected read/write must call this on the server.
 */
export function can(
  actor: Actor | null | undefined,
  permission: PermissionKey,
  scope: ResourceScope = {},
  now: Date = new Date(),
): boolean {
  if (!actor) return false;
  // Graduated members retain their account and history but lose member-only
  // privileges. Suspended/deactivated accounts lose all access.
  if (actor.status !== "ACTIVE") return false;

  const requiredGender = isGenderScopedPermission(permission);
  if (requiredGender && scope.subjectGender !== requiredGender) return false;

  return actor.assignments.some((assignment) => assignmentMatches(assignment, permission, scope, now));
}

function assignmentMatches(
  assignment: RoleAssignmentLike,
  permission: PermissionKey,
  scope: ResourceScope,
  now: Date,
): boolean {
  if (!assignment.permissions.includes(permission)) return false;
  if (!isEffective(assignment, now)) return false;

  if (assignment.genderScope) {
    if (!scope.subjectGender || scope.subjectGender !== assignment.genderScope) return false;
  }

  switch (assignment.scopeType) {
    case "SYSTEM":
      return true;
    case "CAMPUS":
      return Boolean(scope.campusId) && assignment.campusId === scope.campusId;
    case "UNIT":
      return Boolean(scope.unitId) && assignment.unitId === scope.unitId;
    case "FAMILY":
      return Boolean(scope.familyId) && assignment.familyId === scope.familyId;
    case "DCG":
      return Boolean(scope.dcgGroupId) && assignment.dcgGroupId === scope.dcgGroupId;
    default:
      return false;
  }
}

export function isEffective(assignment: RoleAssignmentLike, now: Date = new Date()): boolean {
  if (assignment.effectiveFrom && assignment.effectiveFrom > now) return false;
  if (assignment.effectiveUntil && assignment.effectiveUntil <= now) return false;
  return true;
}

/** True when any of the given permissions is granted in the scope. */
export function canAny(
  actor: Actor | null | undefined,
  permissions: readonly PermissionKey[],
  scope: ResourceScope = {},
  now: Date = new Date(),
): boolean {
  return permissions.some((permission) => can(actor, permission, scope, now));
}

/** True when the actor holds at least one live assignment (any permission). */
export function hasAnyAssignment(actor: Actor | null | undefined, now: Date = new Date()): boolean {
  if (!actor || actor.status !== "ACTIVE") return false;
  return actor.assignments.some((a) => isEffective(a, now));
}

/** Permission helper for a member record: resolves campus and gender together. */
export function canReadMember(
  actor: Actor | null | undefined,
  member: { campusId?: string | null; gender?: "MALE" | "FEMALE" | null },
  includeContact = false,
): boolean {
  const scope: ResourceScope = { campusId: member.campusId, subjectGender: member.gender ?? null };
  const general = can(actor, "members:read", scope);
  const genderSpecific =
    member.gender === "MALE"
      ? can(actor, "members:read.brothers", scope)
      : member.gender === "FEMALE"
        ? can(actor, "members:read.sisters", scope)
        : false;
  if (!general && !genderSpecific) return false;
  return includeContact ? can(actor, "members:read.contact", scope) : true;
}

export function canManageMember(
  actor: Actor | null | undefined,
  member: { campusId?: string | null; gender?: "MALE" | "FEMALE" | null },
): boolean {
  const scope: ResourceScope = { campusId: member.campusId, subjectGender: member.gender ?? null };
  if (can(actor, "members:manage", scope)) return true;
  if (member.gender === "MALE") return can(actor, "members:manage.brothers", scope);
  if (member.gender === "FEMALE") return can(actor, "members:manage.sisters", scope);
  return false;
}

/**
 * Builds the scope for a program. Programs carry exactly one organizational
 * scope; campus is also resolved for unit/family/DCG programs so that campus
 * administrators can operate on them.
 */
export function programScope(program: {
  scope: string;
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
  dcgGroupId?: string | null;
  unit?: { campusId: string } | null;
  family?: { campusId: string } | null;
  dcgGroup?: { campusId: string } | null;
}): ResourceScope {
  switch (program.scope) {
    case "CAMPUS":
      return { campusId: program.campusId };
    case "UNIT":
      return { campusId: program.campusId ?? program.unit?.campusId, unitId: program.unitId };
    case "FAMILY":
      return { campusId: program.campusId ?? program.family?.campusId, familyId: program.familyId };
    case "DCG":
      return { campusId: program.campusId ?? program.dcgGroup?.campusId, dcgGroupId: program.dcgGroupId };
    default:
      return {};
  }
}
