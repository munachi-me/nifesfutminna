/**
 * Permission catalog - granular, scope-aware. No single "admin" boolean.
 * Keys follow "resource:action". Scope resolves at assignment time.
 */
export const PERMISSIONS = [
  "verification:decide",
  "verification:appeal.decide",
  "verification:request",
  "members:read",
  "members:read.contact",
  "members:manage",
  "roles:manage",
  "leadership:manage",
  "units:manage",
  "units:membership.decide",
  "families:manage",
  "families:membership.decide",
  "dcg:manage",
  "programs:manage",
  "programs:approve",
  "announcements:manage",
  "attendance:manage",
  "attendance:mark",
  "attendance:correct",
  "services:manage",
  "files:manage",
  "files:read.private",
  "audit:read",
  "system:manage",
  "system:backup.read",
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number];

export const ROLE_KEYS = [
  "SUPER_ADMIN",
  "CENTRAL_EXEC",
  "CAMPUS_PRESIDENT",
  "CAMPUS_GEN_SEC",
  "CAMPUS_FOLLOWUP_SEC",
  "UNIT_HEAD",
  "UNIT_EXEC",
  "FAMILY_HEAD",
  "FAMILY_EXEC",
  "VERIFIED_MEMBER",
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export type RoleScopeType = "SYSTEM" | "CENTRAL" | "CAMPUS" | "UNIT" | "FAMILY" | "DCG";

/**
 * Default permission templates per role. Actual grants are stored per
 * assignment (RolePermission x RoleAssignment scope) and are configurable -
 * these templates seed the catalog only. Do not treat them as final policy;
 * exact position mapping is an open owner decision (spec section 19).
 */
export const DEFAULT_ROLE_PERMISSIONS: Record<RoleKey, readonly PermissionKey[]> = {
  SUPER_ADMIN: [...PERMISSIONS],
  CENTRAL_EXEC: [
    "verification:decide", "members:read", "members:read.contact", "leadership:manage",
    "programs:manage", "programs:approve", "announcements:manage", "audit:read",
    "attendance:manage", "families:manage", "units:manage",
  ],
  CAMPUS_PRESIDENT: [
    "verification:decide", "members:read", "members:read.contact", "leadership:manage",
    "programs:manage", "programs:approve", "announcements:manage", "attendance:manage",
    "units:manage", "families:manage", "dcg:manage", "services:manage", "audit:read",
  ],
  CAMPUS_GEN_SEC: [
    "verification:decide", "members:read", "members:read.contact", "programs:manage",
    "announcements:manage", "attendance:manage", "services:manage", "audit:read",
  ],
  CAMPUS_FOLLOWUP_SEC: [
    // Verification for own campus ONLY - no unrelated permissions by default.
    "verification:decide", "members:read",
  ],
  UNIT_HEAD: [
    "units:manage", "units:membership.decide", "programs:manage", "announcements:manage",
    "attendance:manage", "attendance:mark", "members:read", "files:manage",
  ],
  UNIT_EXEC: [], // empty by default; unit head grants individually
  FAMILY_HEAD: [
    "families:manage", "families:membership.decide", "programs:manage", "announcements:manage",
    "attendance:manage", "attendance:mark", "members:read",
  ],
  FAMILY_EXEC: [], // empty by default; family head delegates individually
  VERIFIED_MEMBER: ["verification:request"],
};

export interface RoleAssignmentLike {
  roleId: string;
  roleKey: RoleKey;
  scopeType: RoleScopeType;
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
  dcgGroupId?: string | null;
  permissions: readonly PermissionKey[];
}
