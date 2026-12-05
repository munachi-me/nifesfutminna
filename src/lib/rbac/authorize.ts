import type { PermissionKey, RoleAssignmentLike } from "./permissions";
import type { RoleScopeType } from "./permissions";

export interface ResourceScope {
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
  dcgGroupId?: string | null;
}

export interface Actor {
  id: string;
  status: "PENDING_VERIFICATION" | "VERIFIED" | "REJECTED" | "SUSPENDED" | "GRADUATED" | "DEACTIVATED";
  assignments: readonly RoleAssignmentLike[];
}

/**
 * Server-side authorization check. Hiding UI controls is NOT authorization;
 * every protected read/write must call this (or a wrapper) on the server.
 */
export function can(
  actor: Actor | null | undefined,
  permission: PermissionKey,
  scope: ResourceScope = {},
): boolean {
  if (!actor) return false;
  if (actor.status !== "VERIFIED") return false; // pending/suspended/graduated lose privileges
  return actor.assignments.some((a) => scopeMatches(a, permission, scope));
}

function scopeMatches(a: RoleAssignmentLike, permission: PermissionKey, scope: ResourceScope): boolean {
  if (!a.permissions.includes(permission)) return false;
  switch (a.scopeType) {
    case "SYSTEM":
    case "CENTRAL": // central executives: cross-campus per granted permissions
      return true;
    case "CAMPUS":
      return !!scope.campusId && a.campusId === scope.campusId;
    case "UNIT":
      return !!scope.unitId && a.unitId === scope.unitId;
    case "FAMILY":
      return !!scope.familyId && a.familyId === scope.familyId;
    case "DCG":
      return !!scope.dcgGroupId && a.dcgGroupId === scope.dcgGroupId;
    default:
      return false;
  }
}

/** Verification authority per spec 6.4 - unit/family heads CANNOT verify. */
export function canVerifyStudents(actor: Actor | null, campusId: string): boolean {
  return can(actor, "verification:decide", { campusId });
}
