import { prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike, TagLike } from "@/lib/rbac/permissions";

/**
 * Resolves the authorization actor for an already-authenticated user. Web
 * sessions and native bearer sessions both use this function so permissions,
 * campus scope and status checks cannot drift between platforms.
 */
export async function actorForUserId(userId: string, fallbackCampusKey?: string | null): Promise<Actor | null> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      campus: { select: { key: true } },
      roleAssignments: {
        include: { role: { include: { rolePerms: { include: { permission: true } } } } },
      },
      tags: { include: { tag: true } },
    },
  });
  if (!user) return null;

  const assignments: RoleAssignmentLike[] = user.roleAssignments.map((assignment) => ({
    roleId: assignment.roleId,
    roleKey: assignment.role.key as RoleAssignmentLike["roleKey"],
    scopeType: assignment.scopeType,
    campusId: assignment.campusId,
    unitId: assignment.unitId,
    familyId: assignment.familyId,
    dcgGroupId: assignment.dcgGroupId,
    genderScope: assignment.genderScope,
    effectiveFrom: assignment.effectiveFrom,
    effectiveUntil: assignment.effectiveUntil,
    permissions: assignment.role.rolePerms.map((rp) => rp.permission.key as PermissionKey),
  }));

  const tags: TagLike[] = user.tags.map((userTag) => ({
    key: userTag.tag.key,
    name: userTag.tag.name,
    campusId: userTag.campusId,
    unitId: userTag.unitId,
    familyId: userTag.familyId,
  }));

  return {
    id: user.id,
    status: user.status,
    gender: user.gender,
    campusId: user.campusId,
    campusKey: normalizeCampusKey(user.campus?.key) ?? normalizeCampusKey(fallbackCampusKey),
    assignments,
    tags,
  };
}
