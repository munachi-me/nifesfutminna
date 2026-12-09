import type { PrismaClient } from "@prisma/client";
import { bossoPrisma, gkPrisma, prisma } from "@/lib/db/client";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import type { RoleKey, RoleScopeType } from "@/lib/rbac/permissions";

const CAMPUS_ROLE_TITLES: Partial<Record<RoleKey, string>> = {
  CAMPUS_PRESIDENT: "President",
  CAMPUS_VICE_PRESIDENT: "Vice-President",
  CAMPUS_GENERAL_SECRETARY: "General Secretary",
  CAMPUS_AGS: "Assistant General Secretary",
  CAMPUS_FINANCIAL_SECRETARY: "Financial Secretary",
  CAMPUS_TREASURER: "Treasurer",
  CAMPUS_SISTERS_WELFARE_CORD: "Sisters and Welfare Cord",
  CAMPUS_BROTHERS_CORD: "Brothers Cord",
};

const NON_MEMBER_ADMIN_ROLES = new Set<string>(Object.keys(CAMPUS_ROLE_TITLES));
NON_MEMBER_ADMIN_ROLES.add("UNIT_HEAD");
NON_MEMBER_ADMIN_ROLES.add("FAMILY_HEAD");
NON_MEMBER_ADMIN_ROLES.add("DCG_FACILITATOR");
NON_MEMBER_ADMIN_ROLES.add("UNIT_ANNOUNCEMENTS_EXECUTIVE");
NON_MEMBER_ADMIN_ROLES.add("FAMILY_ANNOUNCEMENTS_EXECUTIVE");

export interface AdminPositionOption {
  assignmentId: string;
  roleKey: RoleKey;
  label: string;
  scopeType: RoleScopeType;
  campusId: string | null;
  campusKey?: CampusKey | null;
  unitId: string | null;
  familyId: string | null;
  dcgGroupId: string | null;
}

type AssignmentWithScope = {
  id: string;
  role: { key: string };
  scopeType: RoleScopeType;
  campusId: string | null;
  unitId: string | null;
  familyId: string | null;
  dcgGroupId: string | null;
  campus?: { key: string; name: string } | null;
  unit?: { name: string; headDesignation: string } | null;
  family?: { academicLevel: string; identity: { name: string } } | null;
  dcgGroup?: { name: string } | null;
};

export function isMemberAdminRole(roleKey: string): boolean {
  return NON_MEMBER_ADMIN_ROLES.has(roleKey);
}

export function adminPositionLabel(assignment: AssignmentWithScope): string {
  const campus = assignment.campus ? `${assignment.campus.key} Campus` : "Campus";
  const campusTitle = CAMPUS_ROLE_TITLES[assignment.role.key as RoleKey];
  if (campusTitle) return `${campusTitle} — ${campus}`;
  if (assignment.role.key === "UNIT_HEAD" && assignment.unit) {
    return `${assignment.unit.headDesignation} — ${assignment.unit.name}, ${campus}`;
  }
  if (assignment.role.key === "FAMILY_HEAD" && assignment.family) {
    const fyb = assignment.family.academicLevel === "500" ? " (FYB Cord)" : "";
    return `${assignment.family.identity.name} Forum Head${fyb} — ${campus}`;
  }
  if (assignment.role.key === "UNIT_ANNOUNCEMENTS_EXECUTIVE" && assignment.unit) {
    return `${assignment.unit.name} Announcement Executive — ${campus}`;
  }
  if (assignment.role.key === "FAMILY_ANNOUNCEMENTS_EXECUTIVE" && assignment.family) {
    return `${assignment.family.identity.name} Announcement Executive — ${campus}`;
  }
  if (assignment.role.key === "DCG_FACILITATOR" && assignment.dcgGroup) {
    return `DCG Facilitator — ${assignment.dcgGroup.name}, ${campus}`;
  }
  return assignment.role.key.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (character) => character.toUpperCase());
}

const assignmentInclude = {
  role: { include: { rolePerms: { include: { permission: true } } } },
  campus: { select: { key: true, name: true } },
  unit: { select: { name: true, headDesignation: true } },
  family: { select: { academicLevel: true, identity: { select: { name: true } } } },
  dcgGroup: { select: { name: true } },
} as const;

function toOption(assignment: {
  id: string;
  role: { key: string; rolePerms: { permission: { key: string } }[] };
  scopeType: RoleScopeType;
  campusId: string | null;
  unitId: string | null;
  familyId: string | null;
  dcgGroupId: string | null;
  campus: { key: string; name: string } | null;
  unit: { name: string; headDesignation: string } | null;
  family: { academicLevel: string; identity: { name: string } } | null;
  dcgGroup: { name: string } | null;
}): AdminPositionOption | null {
  if (!isMemberAdminRole(assignment.role.key)) return null;
  if (assignment.role.rolePerms.length === 0) return null;
  if (assignment.scopeType === "CAMPUS" && !assignment.campusId) return null;
  if (assignment.scopeType === "UNIT" && !assignment.unitId) return null;
  if (assignment.scopeType === "FAMILY" && !assignment.familyId) return null;
  if (assignment.scopeType === "DCG" && !assignment.dcgGroupId) return null;
  if (assignment.scopeType === "SYSTEM") return null;
  return {
    assignmentId: assignment.id,
    roleKey: assignment.role.key as RoleKey,
    label: adminPositionLabel(assignment),
    scopeType: assignment.scopeType,
    campusId: assignment.campusId,
    campusKey: normalizeCampusKey(assignment.campus?.key),
    unitId: assignment.unitId,
    familyId: assignment.familyId,
    dcgGroupId: assignment.dcgGroupId,
  };
}

export async function listActiveAdminPositionsForUser(
  userId: string,
  now: Date = new Date(),
  db: PrismaClient = prisma,
): Promise<AdminPositionOption[]> {
  const assignments = await db.roleAssignment.findMany({
    where: {
      userId,
      effectiveFrom: { lte: now },
      OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
      user: { status: "ACTIVE" },
    },
    include: assignmentInclude,
    orderBy: { createdAt: "asc" },
  });
  return assignments.map(toOption).filter((option): option is AdminPositionOption => option !== null);
}

export async function lookupActiveAdminPositionsByEmail(email: string): Promise<AdminPositionOption[]> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];
  const user = await prisma.user.findUnique({ where: { email: normalized }, select: { id: true } });
  if (!user) return [];
  return listActiveAdminPositionsForUser(user.id);
}

export async function lookupActiveAdminPositionsByEmailAcrossCampuses(email: string): Promise<AdminPositionOption[]> {
  const normalized = email.trim().toLowerCase();
  if (!normalized) return [];
  const [gkUser, bossoUser] = await Promise.all([
    gkPrisma.user.findUnique({ where: { email: normalized }, select: { id: true } }),
    bossoPrisma.user.findUnique({ where: { email: normalized }, select: { id: true } }),
  ]);
  const options = await Promise.all([
    gkUser ? listActiveAdminPositionsForUser(gkUser.id, new Date(), gkPrisma) : Promise.resolve([]),
    bossoUser ? listActiveAdminPositionsForUser(bossoUser.id, new Date(), bossoPrisma) : Promise.resolve([]),
  ]);
  return options.flat();
}

export async function getActiveAdminAssignment(
  userId: string,
  assignmentId: string,
  now: Date = new Date(),
  db: PrismaClient = prisma,
) {
  const assignment = await db.roleAssignment.findFirst({
    where: {
      id: assignmentId,
      userId,
      effectiveFrom: { lte: now },
      OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
      user: { status: "ACTIVE" },
    },
    include: assignmentInclude,
  });
  if (!assignment) return null;
  const option = toOption(assignment);
  if (!option) return null;
  return { assignment, option };
}

export function adminLandingPath(option: AdminPositionOption): string {
  if (option.scopeType === "UNIT" && option.unitId) return `/admin/units/${option.unitId}`;
  if (option.scopeType === "FAMILY" && option.familyId) return `/admin/families/${option.familyId}`;
  if (option.scopeType === "DCG" && option.dcgGroupId) return "/admin/dcg";
  return "/admin";
}
