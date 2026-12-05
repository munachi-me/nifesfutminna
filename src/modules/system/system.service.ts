import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { can, type Actor } from "@/lib/rbac/authorize";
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
  if (!can(actor, "system:manage")) return { ok: false as const, reason: "FORBIDDEN" };
  const role = await prisma.role.findUnique({ where: { key: input.roleKey } });
  if (!role) return { ok: false as const, reason: "ROLE_NOT_FOUND" };
  const user = await prisma.user.findUnique({ where: { id: input.userId } });
  if (!user) return { ok: false as const, reason: "USER_NOT_FOUND" };
  if (input.scopeType === "SYSTEM" && input.roleKey !== "SUPER_ADMIN" && input.roleKey !== "MEMBER") {
    return { ok: false as const, reason: "INVALID_SYSTEM_ROLE" };
  }
  if (input.scopeType === "UNIT" && !input.unitId) return { ok: false as const, reason: "UNIT_REQUIRED" };
  if (input.scopeType === "FAMILY" && !input.familyId) return { ok: false as const, reason: "FAMILY_REQUIRED" };
  if (input.scopeType === "DCG" && !input.dcgGroupId) return { ok: false as const, reason: "DCG_REQUIRED" };
  if (input.scopeType === "CAMPUS" && !input.campusId) return { ok: false as const, reason: "CAMPUS_REQUIRED" };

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
      grantedById: actor.id,
    },
  });
  await recordAudit({
    actorId: actor.id,
    action: "system.role.grant",
    entityType: "RoleAssignment",
    entityId: assignment.id,
    after: { userId: input.userId, roleKey: input.roleKey, scopeType: input.scopeType },
  });
  return { ok: true as const, assignmentId: assignment.id };
}

export async function revokeRole(actor: Actor, assignmentId: string, reason: string) {
  if (!can(actor, "system:manage")) return { ok: false as const, reason: "FORBIDDEN" };
  const assignment = await prisma.roleAssignment.findUnique({ where: { id: assignmentId } });
  if (!assignment) return { ok: false as const, reason: "NOT_FOUND" };
  await prisma.roleAssignment.update({ where: { id: assignmentId }, data: { effectiveUntil: new Date() } });
  await recordAudit({
    actorId: actor.id,
    action: "system.role.revoke",
    entityType: "RoleAssignment",
    entityId: assignmentId,
    before: { userId: assignment.userId, scopeType: assignment.scopeType },
    reason,
  });
  return { ok: true as const };
}
