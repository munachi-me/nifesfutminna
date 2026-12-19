/**
 * Permission catalog and default role templates.
 *
 * Two rules drive this file:
 *  1. A designation/tag is identification only; permissions are granted by
 *     role assignments. Tags never appear here.
 *  2. Only the four general campus administrators receive broad campus
 *     administration. Unit Heads, Family Heads and gender cords receive
 *     resource-scoped or gender-scoped permissions only.
 */
export const PERMISSIONS = [
  // Member records
  "members:read",
  "members:read.contact",
  "members:manage",
  "members:read.brothers",
  "members:manage.brothers",
  "members:read.sisters",
  "members:manage.sisters",
  // Leadership and designations
  "leadership:manage",
  "tags:manage",
  "roles:manage",
  // Units
  "units:manage",
  "units:membership.decide",
  // Families
  "families:manage",
  "families:membership.decide",
  "families:head.assign",
  "families:reassign",
  // DCG (GK only)
  "dcg:manage",
  "dcg:cell.manage",
  "dcg:facilitator.manage",
  "dcg:content.manage",
  "dcg:membership.decide",
  // Programs and announcements
  "programs:manage",
  "programs:approve",
  "announcements:manage",
  // Attendance
  "attendance:manage",
  "attendance:mark",
  "attendance:correct",
  // External services and private prayer requests
  "services:manage",
  "services:review",
  "prayer:manage",
  // Birthdays and celebratory publications
  "birthdays:manage",
  // Files
  "files:manage",
  "files:read.private",
  // Governance
  "audit:read",
  "accounts:deletion.review",
  "system:manage",
  "system:backup.read",
  "storage:manage",
] as const;

export type PermissionKey = (typeof PERMISSIONS)[number];

export const ROLE_KEYS = [
  "SUPER_ADMIN",
  "CAMPUS_PRESIDENT",
  "CAMPUS_VICE_PRESIDENT",
  "CAMPUS_GENERAL_SECRETARY",
  "CAMPUS_AGS",
  "CAMPUS_FINANCIAL_SECRETARY",
  "CAMPUS_TREASURER",
  "CAMPUS_SISTERS_WELFARE_CORD",
  "CAMPUS_BROTHERS_CORD",
  "ASSISTANT_BROTHERS_CORD",
  "ASSISTANT_SISTERS_CORD",
  "UNIT_HEAD",
  "FAMILY_HEAD",
  "DCG_FACILITATOR",
  "UNIT_ANNOUNCEMENTS_EXECUTIVE",
  "FAMILY_ANNOUNCEMENTS_EXECUTIVE",
  "MEMBER",
] as const;

export type RoleKey = (typeof ROLE_KEYS)[number];

export type RoleScopeType = "SYSTEM" | "CAMPUS" | "UNIT" | "FAMILY" | "DCG";

/** Broad campus administration: President, VP, General Secretary, AGS. */
const GENERAL_CAMPUS_ADMIN: readonly PermissionKey[] = [
  "members:read",
  "members:read.contact",
  "members:manage",
  "leadership:manage",
  "tags:manage",
  "units:manage",
  "units:membership.decide",
  "families:manage",
  "families:membership.decide",
  "families:head.assign",
  "families:reassign",
  "dcg:manage",
  "dcg:cell.manage",
  "dcg:facilitator.manage",
  "dcg:content.manage",
  "dcg:membership.decide",
  "programs:manage",
  "programs:approve",
  "announcements:manage",
  "attendance:manage",
  "attendance:mark",
  "attendance:correct",
  "services:manage",
  "services:review",
  "files:manage",
  "files:read.private",
  "birthdays:manage",
  "audit:read",
  "accounts:deletion.review",
];

const UNIT_HEAD_PERMISSIONS: readonly PermissionKey[] = [
  "units:manage",
  // Unit-scoped so only the Prayer Unit Head can manage prayer requests.
  "prayer:manage",
  "units:membership.decide",
  "programs:manage",
  "announcements:manage",
  "attendance:manage",
  "attendance:mark",
  "attendance:correct",
  "members:read",
  "files:manage",
  "files:read.private",
];

const FAMILY_HEAD_PERMISSIONS: readonly PermissionKey[] = [
  "families:manage",
  "families:membership.decide",
  "programs:manage",
  "announcements:manage",
  "attendance:manage",
  "attendance:mark",
  "attendance:correct",
  "members:read",
  "files:manage",
  "files:read.private",
];

/**
 * A facilitator is an operational DCG assignment, never an Exco designation.
 * Permissions are intentionally cell-scoped through a DCG RoleAssignment.
 */
const DCG_FACILITATOR_PERMISSIONS: readonly PermissionKey[] = [
  "dcg:cell.manage",
  "dcg:membership.decide",
  "programs:manage",
  "announcements:manage",
  "attendance:manage",
  "attendance:mark",
  "attendance:correct",
  "members:read",
  "files:manage",
  "files:read.private",
];

/**
 * Default templates. The seed writes these into RolePermission rows; they are
 * configurable by the Super Administrator afterwards.
 */
const CAMPUS_PRAYER_ADMIN: readonly PermissionKey[] = [...GENERAL_CAMPUS_ADMIN, "prayer:manage"];

export const DEFAULT_ROLE_PERMISSIONS: Record<RoleKey, readonly PermissionKey[]> = {
  SUPER_ADMIN: [...PERMISSIONS],
  CAMPUS_PRESIDENT: CAMPUS_PRAYER_ADMIN,
  CAMPUS_VICE_PRESIDENT: CAMPUS_PRAYER_ADMIN,
  CAMPUS_GENERAL_SECRETARY: CAMPUS_PRAYER_ADMIN,
  // AGS keeps general campus administration but not prayer-request access.
  CAMPUS_AGS: GENERAL_CAMPUS_ADMIN,
  // Council members without general administration: identification + read only.
  CAMPUS_FINANCIAL_SECRETARY: ["members:read"],
  CAMPUS_TREASURER: ["members:read"],
  CAMPUS_SISTERS_WELFARE_CORD: ["members:read.sisters", "members:manage.sisters"],
  CAMPUS_BROTHERS_CORD: ["members:read.brothers", "members:manage.brothers"],
  // Assistant Cords are designations, not Main House or Unit positions. They
  // intentionally carry no default administrative permission.
  ASSISTANT_BROTHERS_CORD: [],
  ASSISTANT_SISTERS_CORD: [],
  UNIT_HEAD: UNIT_HEAD_PERMISSIONS,
  FAMILY_HEAD: FAMILY_HEAD_PERMISSIONS,
  DCG_FACILITATOR: DCG_FACILITATOR_PERMISSIONS,
  // Appointment by the Unit/Family Head. Announcements only; no member,
  // program, attendance, finance or organizational administration.
  UNIT_ANNOUNCEMENTS_EXECUTIVE: ["announcements:manage"],
  FAMILY_ANNOUNCEMENTS_EXECUTIVE: ["announcements:manage"],
  MEMBER: [],
};

export const ROLE_NAMES: Record<RoleKey, string> = {
  SUPER_ADMIN: "Super Administrator",
  CAMPUS_PRESIDENT: "Campus President",
  CAMPUS_VICE_PRESIDENT: "Campus Vice President",
  CAMPUS_GENERAL_SECRETARY: "Campus General Secretary",
  CAMPUS_AGS: "Asst General Secretary",
  CAMPUS_FINANCIAL_SECRETARY: "Financial Secretary",
  CAMPUS_TREASURER: "Treasurer",
  CAMPUS_SISTERS_WELFARE_CORD: "Sister & Welfare Cord",
  CAMPUS_BROTHERS_CORD: "Brothers Cord",
  ASSISTANT_BROTHERS_CORD: "Assistant Brothers Cord",
  ASSISTANT_SISTERS_CORD: "Assistant Sisters Cord",
  UNIT_HEAD: "Unit Head",
  FAMILY_HEAD: "Family LC",
  DCG_FACILITATOR: "DCG Facilitator",
  UNIT_ANNOUNCEMENTS_EXECUTIVE: "Unit Announcement Executive",
  FAMILY_ANNOUNCEMENTS_EXECUTIVE: "Family Announcement Executive",
  MEMBER: "Member",
};

/** Gender-specific permission pairs used by the cords. */
export const BROTHERS_PERMISSIONS: readonly PermissionKey[] = ["members:read.brothers", "members:manage.brothers"];
export const SISTERS_PERMISSIONS: readonly PermissionKey[] = ["members:read.sisters", "members:manage.sisters"];

export function isGenderScopedPermission(permission: PermissionKey): "MALE" | "FEMALE" | null {
  if (BROTHERS_PERMISSIONS.includes(permission)) return "MALE";
  if (SISTERS_PERMISSIONS.includes(permission)) return "FEMALE";
  return null;
}

export interface RoleAssignmentLike {
  roleId: string;
  roleKey: RoleKey;
  scopeType: RoleScopeType;
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
  dcgGroupId?: string | null;
  genderScope?: "MALE" | "FEMALE" | null;
  effectiveFrom?: Date | null;
  effectiveUntil?: Date | null;
  permissions: readonly PermissionKey[];
}

export interface TagLike {
  key: string;
  name: string;
  campusId?: string | null;
  unitId?: string | null;
  familyId?: string | null;
}
