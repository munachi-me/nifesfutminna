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
  /** Campus database that owns this actor. Null only for the Super Administrator. */
  campusKey?: "GK" | "BOSSO" | null;
  assignments: readonly RoleAssignmentLike[];
  /** Identification only. Never consulted by can(). */
  tags?: readonly TagLike[];
  /** Environment-authenticated Super Administrator; never a database user. */
  isSuperAdmin?: boolean;
  /** The single role assignment selected in the current admin session. */
  adminAssignmentId?: string | null;
  /** Route prefix for the current workspace, including an explicit campus segment. */
  workspaceBase?: string;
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

/** Permanent destructive operations are reserved for the Super Administrator. */
export function canPurge(actor: Actor | null | undefined, now: Date = new Date()): boolean {
  if (!actor || actor.status !== "ACTIVE") return false;
  return actor.isSuperAdmin === true || can(actor, "system:manage", {}, now);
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

/**
 * True when the actor can enter the administration area. A general MEMBER
 * assignment carries no permissions and must not reveal admin navigation.
 */
export function hasAdminAccess(actor: Actor | null | undefined, now: Date = new Date()): boolean {
  if (!actor || actor.status !== "ACTIVE") return false;
  return actor.assignments.some((a) => isEffective(a, now) && a.permissions.length > 0);
}


/** True when the member has at least one live, non-member administrative assignment. */
export function hasAdministrativeAssignment(actor: Actor | null | undefined, now: Date = new Date()): boolean {
  if (!actor || actor.status !== "ACTIVE") return false;
  if (actor.isSuperAdmin) return true;
  return actor.assignments.some(
    (assignment) =>
      isEffective(assignment, now) &&
      assignment.permissions.length > 0 &&
      assignment.roleKey !== "MEMBER" &&
      assignment.roleKey !== "SUPER_ADMIN",
  );
}

/**
 * Only the Super Administrator, a campus President or a campus Vice President
 * may grant or revoke administrative assignments. The campus scope is checked
 * against the target record before any write.
 */
export function canManageAdministrativeAssignments(
  actor: Actor | null | undefined,
  campusId?: string | null,
  now: Date = new Date(),
): boolean {
  if (!actor || actor.status !== "ACTIVE") return false;
  if (actor.isSuperAdmin) return true;
  if (!campusId) return false;
  return actor.assignments.some(
    (assignment) =>
      isEffective(assignment, now) &&
      assignment.permissions.length > 0 &&
      (assignment.roleKey === "CAMPUS_PRESIDENT" || assignment.roleKey === "CAMPUS_VICE_PRESIDENT") &&
      assignment.campusId === campusId,
  );
}

/** True when a live assignment carries one of the supplied permissions. */
export function hasPermissionAssignment(
  actor: Actor | null | undefined,
  permissions: readonly PermissionKey[],
  now: Date = new Date(),
): boolean {
  if (!actor || actor.status !== "ACTIVE") return false;
  return actor.assignments.some(
    (a) => isEffective(a, now) && a.permissions.some((permission) => permissions.includes(permission)),
  );
}

/** Campus IDs explicitly granted for a campus-scoped permission. */
export function campusIdsFor(
  actor: Actor | null | undefined,
  permissions: readonly PermissionKey[],
  now: Date = new Date(),
): string[] {
  if (!actor) return [];
  return [
    ...new Set(
      actor.assignments
        .filter(
          (a) =>
            a.scopeType === "CAMPUS" &&
            a.campusId &&
            isEffective(a, now) &&
            a.permissions.some((permission) => permissions.includes(permission)),
        )
        .map((a) => a.campusId as string),
    ),
  ];
}

/** Unit IDs explicitly granted for a unit-scoped permission. */
export function unitIdsFor(
  actor: Actor | null | undefined,
  permissions: readonly PermissionKey[],
  now: Date = new Date(),
): string[] {
  if (!actor) return [];
  return [
    ...new Set(
      actor.assignments
        .filter(
          (a) =>
            a.scopeType === "UNIT" &&
            a.unitId &&
            isEffective(a, now) &&
            a.permissions.some((permission) => permissions.includes(permission)),
        )
        .map((a) => a.unitId as string),
    ),
  ];
}

/** Family IDs explicitly granted for a family-scoped permission. */
export function familyIdsFor(
  actor: Actor | null | undefined,
  permissions: readonly PermissionKey[],
  now: Date = new Date(),
): string[] {
  if (!actor) return [];
  return [
    ...new Set(
      actor.assignments
        .filter(
          (a) =>
            a.scopeType === "FAMILY" &&
            a.familyId &&
            isEffective(a, now) &&
            a.permissions.some((permission) => permissions.includes(permission)),
        )
        .map((a) => a.familyId as string),
    ),
  ];
}

/** DCG group IDs explicitly granted for a DCG-scoped permission. */
export function dcgGroupIdsFor(
  actor: Actor | null | undefined,
  permissions: readonly PermissionKey[],
  now: Date = new Date(),
): string[] {
  if (!actor) return [];
  return [
    ...new Set(
      actor.assignments
        .filter(
          (a) =>
            a.scopeType === "DCG" &&
            a.dcgGroupId &&
            isEffective(a, now) &&
            a.permissions.some((permission) => permissions.includes(permission)),
        )
        .map((a) => a.dcgGroupId as string),
    ),
  ];
}

/** Permission helper for a member record: resolves campus and gender together. */
export function canReadMember(
  actor: Actor | null | undefined,
  member: {
    campusId?: string | null;
    gender?: "MALE" | "FEMALE" | null;
    unitIds?: readonly string[];
    familyIds?: readonly string[];
  },
  includeContact = false,
): boolean {
  const scopes: ResourceScope[] = [
    { campusId: member.campusId, subjectGender: member.gender ?? null },
    ...(member.unitIds ?? []).map((unitId) => ({ campusId: member.campusId, unitId, subjectGender: member.gender ?? null })),
    ...(member.familyIds ?? []).map((familyId) => ({ campusId: member.campusId, familyId, subjectGender: member.gender ?? null })),
  ];
  const general = scopes.some((scope) => can(actor, "members:read", scope));
  const genderSpecific =
    member.gender === "MALE"
      ? scopes.some((scope) => can(actor, "members:read.brothers", scope))
      : member.gender === "FEMALE"
        ? scopes.some((scope) => can(actor, "members:read.sisters", scope))
        : false;
  if (!general && !genderSpecific) return false;
  return includeContact ? scopes.some((scope) => can(actor, "members:read.contact", scope)) : true;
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
