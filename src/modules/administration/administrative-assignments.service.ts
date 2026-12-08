import { prisma } from "@/lib/db/client";
import { canManageAdministrativeAssignments, type Actor } from "@/lib/rbac/authorize";
import { actorAuditLabel, actorUserId } from "@/lib/rbac/actor";
import type { RoleKey } from "@/lib/rbac/permissions";
import { recordAudit } from "@/modules/audit/audit.service";
import { assignCampusPosition } from "@/modules/leadership/leadership.service";
import { assignFamilyHead, assignUnitHead } from "@/modules/membership/membership.service";
import { endTag, removePositionTags, removeUnitHeadTag } from "@/modules/tags/designation.service";
import { DESIGNATION } from "@/lib/rbac/designations";

const CAMPUS_ROLE_POSITION: Partial<Record<RoleKey, string>> = {
  CAMPUS_PRESIDENT: "PRESIDENT",
  CAMPUS_VICE_PRESIDENT: "VICE_PRESIDENT",
  CAMPUS_GENERAL_SECRETARY: "GENERAL_SECRETARY",
  CAMPUS_AGS: "AGS",
  CAMPUS_FINANCIAL_SECRETARY: "FINANCIAL_SECRETARY",
  CAMPUS_TREASURER: "TREASURER",
  CAMPUS_SISTERS_WELFARE_CORD: "SISTERS_WELFARE_CORD",
  CAMPUS_BROTHERS_CORD: "BROTHERS_CORD",
};

function campusRoleKey(positionKey: string): RoleKey | null {
  const entry = (Object.entries(CAMPUS_ROLE_POSITION) as [RoleKey, string][]).find(([, key]) => key === positionKey);
  return entry?.[0] ?? null;
}

export interface AssignablePosition {
  key: string;
  kind: "CAMPUS" | "UNIT" | "FAMILY";
  label: string;
  roleKey: RoleKey;
  campusId: string;
  unitId?: string;
  familyId?: string;
}

export interface MemberAssignmentView {
  id: string;
  roleKey: RoleKey;
  label: string;
  scopeType: string;
  campusId: string | null;
  campusKey: string | null;
  unitId: string | null;
  unitName: string | null;
  familyId: string | null;
  familyName: string | null;
  effectiveFrom: Date;
  effectiveUntil: Date | null;
  grantedByName: string | null;
  permissions: string[];
}

type PermissionSnapshot = {
  assignmentId: string;
  role: string;
  scopeType: string;
  campusId: string | null;
  unitId: string | null;
  familyId: string | null;
  permissions: string[];
};

async function permissionSnapshot(userId: string, now: Date = new Date()): Promise<PermissionSnapshot[]> {
  const rows = await prisma.roleAssignment.findMany({
    where: {
      userId,
      effectiveFrom: { lte: now },
      OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
    },
    include: { role: { include: { rolePerms: { include: { permission: true } } } } },
    orderBy: { createdAt: "asc" },
  });
  return rows.map((row) => ({
    assignmentId: row.id,
    role: row.role.key,
    scopeType: row.scopeType,
    campusId: row.campusId,
    unitId: row.unitId,
    familyId: row.familyId,
    permissions: row.role.rolePerms.map((item) => item.permission.key).sort(),
  }));
}

function canManageTarget(actor: Actor, campusId: string | null): boolean {
  return Boolean(campusId) && canManageAdministrativeAssignments(actor, campusId);
}

export async function listAssignablePositions(actor: Actor, campusId: string): Promise<AssignablePosition[]> {
  if (!canManageTarget(actor, campusId)) return [];
  const [positions, units, families] = await Promise.all([
    prisma.campusLeadershipPosition.findMany({
      where: { campusId, isActive: true, assignments: { none: { effectiveUntil: null } } },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.unit.findMany({
      where: { campusId, isActive: true, memberships: { none: { role: "HEAD", status: "ACTIVE" } } },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: { campusId, isActive: true, headTerms: { none: { endedAt: null } } },
      include: { identity: true },
      orderBy: { academicLevel: "asc" },
    }),
  ]);

  return [
    ...positions.flatMap((position) => {
      const roleKey = campusRoleKey(position.key);
      return roleKey
        ? [{ key: `CAMPUS:${position.key}`, kind: "CAMPUS" as const, label: position.title, roleKey, campusId }]
        : [];
    }),
    ...units.map((unit) => ({
      key: `UNIT:${unit.id}`,
      kind: "UNIT" as const,
      label: `${unit.headDesignation} (${unit.name})`,
      roleKey: "UNIT_HEAD" as const,
      campusId,
      unitId: unit.id,
    })),
    ...families.map((family) => ({
      key: `FAMILY:${family.id}`,
      kind: "FAMILY" as const,
      label: `${family.identity.name} Forum Head${family.academicLevel === "500" ? " (FYB Cord)" : ""}`,
      roleKey: "FAMILY_HEAD" as const,
      campusId,
      familyId: family.id,
    })),
  ];
}

export async function assignAdministrativePosition(
  actor: Actor,
  input: { userId: string; positionKey: string; reason?: string },
) {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) return { ok: false as const, reason: "USER_NOT_FOUND" };
  if (!user.campusId) return { ok: false as const, reason: "CAMPUS_REQUIRED" };
  if (!canManageTarget(actor, user.campusId)) return { ok: false as const, reason: "FORBIDDEN" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (!actor.isSuperAdmin && actor.id === user.id) return { ok: false as const, reason: "SELF_ASSIGN_FORBIDDEN" };

  const [kind, identifier] = input.positionKey.split(":");
  if (!kind || !identifier) return { ok: false as const, reason: "INVALID_POSITION" };

  const before = await permissionSnapshot(user.id);
  let result:
    | { ok: true; label: string; roleKey: RoleKey }
    | { ok: false; reason: string };

  if (kind === "CAMPUS") {
    const position = await prisma.campusLeadershipPosition.findUnique({
      where: { campusId_key: { campusId: user.campusId, key: identifier } },
    });
    if (!position) return { ok: false as const, reason: "POSITION_NOT_FOUND" };
    const roleKey = campusRoleKey(identifier);
    if (!roleKey) return { ok: false as const, reason: "INVALID_POSITION" };
    const assigned = await assignCampusPosition({
      actor,
      campusId: user.campusId,
      positionKey: identifier,
      userId: user.id,
      notes: input.reason,
    });
    result = assigned.ok ? { ok: true, label: position.title, roleKey } : assigned;
  } else if (kind === "UNIT") {
    const unit = await prisma.unit.findUnique({ where: { id: identifier } });
    if (!unit || unit.campusId !== user.campusId) return { ok: false as const, reason: "UNIT_NOT_FOUND" };
    const assigned = await assignUnitHead({
      actor,
      unitId: unit.id,
      userId: user.id,
      reason: input.reason ?? "Administrative appointment",
    });
    result = assigned.ok ? { ok: true, label: unit.headDesignation, roleKey: "UNIT_HEAD" } : assigned;
  } else if (kind === "FAMILY") {
    const family = await prisma.campusFamily.findUnique({
      where: { id: identifier },
      include: { identity: true },
    });
    if (!family || family.campusId !== user.campusId) return { ok: false as const, reason: "FAMILY_NOT_FOUND" };
    const assigned = await assignFamilyHead({
      actor,
      familyId: family.id,
      userId: user.id,
      reason: input.reason ?? "Administrative appointment",
    });
    result = assigned.ok
      ? {
          ok: true,
          label: `${family.identity.name} Forum Head${family.academicLevel === "500" ? " (FYB Cord)" : ""}`,
          roleKey: "FAMILY_HEAD",
        }
      : assigned;
  } else {
    return { ok: false as const, reason: "INVALID_POSITION" };
  }

  if (!result.ok) return result;

  const after = await permissionSnapshot(user.id);
  await recordAudit({
    actorId: actorUserId(actor),
    actorType: actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(actor),
    action: "admin.assignment.grant",
    entityType: "User",
    entityId: user.id,
    before,
    after: { position: result.label, roleKey: result.roleKey, permissions: after },
    reason: input.reason,
  });
  return { ok: true as const, label: result.label };
}

export async function revokeAdministrativeAssignment(
  actor: Actor,
  input: { assignmentId: string; reason: string },
) {
  const assignment = await prisma.roleAssignment.findUnique({
    where: { id: input.assignmentId },
    include: {
      role: true,
      user: { select: { id: true, campusId: true } },
      unit: { select: { id: true, campusId: true } },
      family: { select: { id: true, campusId: true } },
      campus: { select: { id: true, key: true } },
    },
  });
  if (!assignment) return { ok: false as const, reason: "NOT_FOUND" };
  const campusId = assignment.campusId ?? assignment.unit?.campusId ?? assignment.family?.campusId ?? null;
  if (!canManageTarget(actor, campusId)) return { ok: false as const, reason: "FORBIDDEN" };
  if (!actor.isSuperAdmin && actor.id === assignment.userId) {
    return { ok: false as const, reason: "SELF_REVOKE_FORBIDDEN" };
  }
  if (assignment.effectiveUntil && assignment.effectiveUntil <= new Date()) {
    return { ok: false as const, reason: "ALREADY_INACTIVE" };
  }
  if (assignment.role.key === "SUPER_ADMIN" || assignment.role.key === "MEMBER") {
    return { ok: false as const, reason: "ROLE_NOT_REVOCABLE_HERE" };
  }

  const before = await permissionSnapshot(assignment.userId);
  const now = new Date();
  const roleKey = assignment.role.key as RoleKey;

  await prisma.$transaction(async (tx) => {
    await tx.roleAssignment.update({ where: { id: assignment.id }, data: { effectiveUntil: now } });

    if (CAMPUS_ROLE_POSITION[roleKey] && assignment.campusId) {
      const position = await tx.campusLeadershipPosition.findUnique({
        where: { campusId_key: { campusId: assignment.campusId, key: CAMPUS_ROLE_POSITION[roleKey]! } },
      });
      if (position) {
        await tx.leadershipAssignment.updateMany({
          where: { positionId: position.id, userId: assignment.userId, effectiveUntil: null },
          data: { effectiveUntil: now },
        });
      }
    } else if (roleKey === "UNIT_HEAD" && assignment.unitId) {
      await tx.unitMembership.updateMany({
        where: { unitId: assignment.unitId, userId: assignment.userId, role: "HEAD" },
        data: { role: "MEMBER" },
      });
    } else if (roleKey === "FAMILY_HEAD" && assignment.familyId) {
      await tx.familyHeadTerm.updateMany({
        where: { familyId: assignment.familyId, userId: assignment.userId, endedAt: null },
        data: { endedAt: now },
      });
      await tx.familyMembership.updateMany({
        where: { familyId: assignment.familyId, userId: assignment.userId, role: "HEAD" },
        data: { role: "MEMBER" },
      });
    }
  });

  if (CAMPUS_ROLE_POSITION[roleKey] && assignment.campusId) {
    await removePositionTags({
      userId: assignment.userId,
      campusId: assignment.campusId,
      positionKey: CAMPUS_ROLE_POSITION[roleKey]!,
    });
  } else if (roleKey === "UNIT_HEAD" && assignment.unitId) {
    await removeUnitHeadTag({
      userId: assignment.userId,
      unitId: assignment.unitId,
      campusId: campusId!,
    });
  } else if (roleKey === "FAMILY_HEAD" && assignment.familyId) {
    await endTag({
      userId: assignment.userId,
      key: DESIGNATION.FAMILY_HEAD,
      scope: { campusId, familyId: assignment.familyId },
    });
    await endTag({
      userId: assignment.userId,
      key: DESIGNATION.FYB_CORD,
      scope: { campusId, familyId: assignment.familyId },
    });
  }

  const after = await permissionSnapshot(assignment.userId);
  await recordAudit({
    actorId: actorUserId(actor),
    actorType: actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(actor),
    action: "admin.assignment.revoke",
    entityType: "User",
    entityId: assignment.userId,
    before,
    after: { roleKey, permissions: after },
    reason: input.reason,
  });
  return { ok: true as const };
}

export async function listMemberAdministrativeAssignments(userId: string): Promise<MemberAssignmentView[]> {
  const rows = await prisma.roleAssignment.findMany({
    where: {
      userId,
      role: { key: { notIn: ["MEMBER", "SUPER_ADMIN"] } },
    },
    include: {
      role: { include: { rolePerms: { include: { permission: true } } } },
      campus: { select: { key: true } },
      unit: { select: { name: true } },
      family: { select: { identity: { select: { name: true } } } },
      grantedBy: { select: { name: true } },
    },
    orderBy: [{ effectiveUntil: "asc" }, { createdAt: "desc" }],
    take: 100,
  });
  return rows.map((row) => ({
    id: row.id,
    roleKey: row.role.key as RoleKey,
    label:
      row.role.key === "UNIT_HEAD"
        ? `${row.unit?.name ?? "Unit"} Unit Head`
        : row.role.key === "FAMILY_HEAD"
          ? `${row.family?.identity.name ?? "Forum"} Forum Head`
          : row.role.name,
    scopeType: row.scopeType,
    campusId: row.campusId,
    campusKey: row.campus?.key ?? null,
    unitId: row.unitId,
    unitName: row.unit?.name ?? null,
    familyId: row.familyId,
    familyName: row.family?.identity.name ?? null,
    effectiveFrom: row.effectiveFrom,
    effectiveUntil: row.effectiveUntil,
    grantedByName: row.grantedBy?.name ?? null,
    permissions: row.role.rolePerms.map((item) => item.permission.key).sort(),
  }));
}

export async function listAssignmentHistory(userId: string) {
  return prisma.auditLog.findMany({
    where: {
      entityType: "User",
      entityId: userId,
      action: { in: ["admin.assignment.grant", "admin.assignment.revoke"] },
    },
    include: { actor: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}
