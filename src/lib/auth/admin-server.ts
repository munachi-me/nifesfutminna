import { getAdminContext } from "./admin-context";
import { getActiveAuthSession } from "./server";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike, TagLike } from "@/lib/rbac/permissions";
import { getActiveAdminAssignment } from "@/modules/administration/admin-positions";

export interface AdminActor extends Actor {
  isSuperAdmin: boolean;
  adminAssignmentId: string | null;
  roleLabel: string;
}

export interface AdminSessionView {
  actor: AdminActor;
  isSuperAdmin: boolean;
  roleLabel: string;
  user: {
    name: string;
    username: string | null;
    email: string;
    imageUrl: string | null;
    campusName: string | null;
  };
}

/**
 * Resolves only a member-backed ordinary administrator. The dedicated Super
 * Administrator cookie is deliberately ignored here: it must never satisfy the
 * ordinary admin authorization boundary.
 */
export async function getOrdinaryAdminActor(): Promise<AdminActor | null> {
  const context = await getAdminContext();
  if (!context) return null;

  const activeSession = await getActiveAuthSession();
  if (!activeSession || activeSession.session.user.id !== context.userId) return null;
  const db = prisma;

  const [user, active] = await Promise.all([
    db.user.findUnique({
      where: { id: context.userId },
      include: { tags: { include: { tag: true } } },
    }),
    getActiveAdminAssignment(context.userId, context.assignmentId),
  ]);
  if (!user || user.status !== "ACTIVE" || !active) return null;

  const { assignment, option } = active;
  const roleAssignment: RoleAssignmentLike = {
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
    permissions: assignment.role.rolePerms.map((row) => row.permission.key as PermissionKey),
  };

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
    campusKey: activeSession.campusKey,
    assignments: [roleAssignment],
    tags,
    isSuperAdmin: false,
    adminAssignmentId: assignment.id,
    roleLabel: option.label,
  };
}

export async function getOrdinaryAdminSessionView(): Promise<AdminSessionView | null> {
  const actor = await getOrdinaryAdminActor();
  if (!actor) return null;
  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      name: true,
      username: true,
      email: true,
      photoFileId: true,
      campus: { select: { name: true } },
    },
  });
  if (!user) return null;
  return {
    actor,
    isSuperAdmin: false,
    roleLabel: actor.roleLabel,
    user: {
      name: user.name,
      username: user.username,
      email: user.email,
      imageUrl: user.photoFileId ? `/api/files/${user.photoFileId}` : null,
      campusName: user.campus?.name ?? null,
    },
  };
}

/** Compatibility alias. Ordinary-admin-only by design. */
export const getAdminActor = getOrdinaryAdminActor;
export const getAdminSessionView = getOrdinaryAdminSessionView;
