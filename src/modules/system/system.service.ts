import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { canManageAdministrativeAssignments, type Actor } from "@/lib/rbac/authorize";
import { actorAuditLabel, actorUserId } from "@/lib/rbac/actor";
import type { RoleKey, RoleScopeType } from "@/lib/rbac/permissions";

export async function grantRole(
  actor: Actor,
  input: {
    userId: string;
    roleKey: RoleKey;
    scopeType: RoleScopeType;
    campusId?: string | null;
    unitId?: string | null;
    familyId?: string | null;
    dcgGroupId?: string | null;
    genderScope?: "MALE" | "FEMALE" | null;
  },
) {
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) return { ok: false as const, reason: "USER_NOT_FOUND" };
  if (String(input.roleKey) === "SUPER_ADMIN") return { ok: false as const, reason: "SUPER_ADMIN_IS_ENVIRONMENT_ONLY" };
  if (!canManageAdministrativeAssignments(actor, input.campusId ?? user.campusId)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  const role = await prisma.role.findUnique({ where: { key: input.roleKey } });
  if (!role) return { ok: false as const, reason: "ROLE_NOT_FOUND" };
  if (input.scopeType === "SYSTEM" && input.roleKey !== "SUPER_ADMIN" && input.roleKey !== "MEMBER") {
    return { ok: false as const, reason: "INVALID_SYSTEM_ROLE" };
  }
  if (input.scopeType === "UNIT" && !input.unitId) return { ok: false as const, reason: "UNIT_REQUIRED" };
  if (input.scopeType === "FAMILY" && !input.familyId) return { ok: false as const, reason: "FAMILY_REQUIRED" };
  if (input.scopeType === "DCG" && !input.dcgGroupId) return { ok: false as const, reason: "DCG_REQUIRED" };
  if (input.scopeType === "CAMPUS" && !input.campusId) return { ok: false as const, reason: "CAMPUS_REQUIRED" };

  const campusId = input.campusId ?? user.campusId;
  const existing = await prisma.roleAssignment.findFirst({
    where: {
      userId: input.userId,
      roleId: role.id,
      scopeType: input.scopeType,
      campusId,
      unitId: input.unitId ?? null,
      familyId: input.familyId ?? null,
      dcgGroupId: input.dcgGroupId ?? null,
      genderScope: input.genderScope ?? null,
      effectiveUntil: null,
    },
    select: { id: true },
  });
  if (existing) return { ok: true as const, assignmentId: existing.id, existing: true };

  const assignment = await prisma.roleAssignment.create({
    data: {
      userId: input.userId,
      roleId: role.id,
      scopeType: input.scopeType,
      campusId: input.campusId ?? user.campusId,
      unitId: input.unitId,
      familyId: input.familyId,
      dcgGroupId: input.dcgGroupId,
      genderScope: input.genderScope,
      grantedById: actorUserId(actor),
    },
  });
  await recordAudit({
    actorId: actorUserId(actor),
    actorType: actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(actor),
    action: "system.role.grant",
    entityType: "RoleAssignment",
    entityId: assignment.id,
    after: { userId: input.userId, roleKey: input.roleKey, scopeType: input.scopeType },
  });
  return { ok: true as const, assignmentId: assignment.id };
}

export async function revokeRole(actor: Actor, assignmentId: string, reason: string) {
  const assignment = await prisma.roleAssignment.findUnique({
    where: { id: assignmentId },
    include: { role: true, user: { select: { campusId: true } } },
  });
  if (!assignment) return { ok: false as const, reason: "NOT_FOUND" };
  if (assignment.role.key === "SUPER_ADMIN") return { ok: false as const, reason: "SUPER_ADMIN_IS_ENVIRONMENT_ONLY" };
  if (!canManageAdministrativeAssignments(actor, assignment.campusId ?? assignment.user.campusId)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  if (!actor.isSuperAdmin && actor.id === assignment.userId) {
    return { ok: false as const, reason: "SELF_REVOKE_FORBIDDEN" };
  }
  const revoked = await prisma.roleAssignment.updateMany({
    where: { id: assignmentId, effectiveUntil: null },
    data: { effectiveUntil: new Date() },
  });
  if (revoked.count === 0) return { ok: false as const, reason: "ALREADY_REVOKED" };
  await recordAudit({
    actorId: actorUserId(actor),
    actorType: actor.isSuperAdmin ? "SYSTEM" : "USER",
    actorLabel: actorAuditLabel(actor),
    action: "system.role.revoke",
    entityType: "RoleAssignment",
    entityId: assignmentId,
    before: { userId: assignment.userId, scopeType: assignment.scopeType },
    reason,
  });
  return { ok: true as const };
}
