import { headers } from "next/headers";
import { auth } from "./auth";
import { getAdminContext } from "./admin-context";
import { getSuperAdminSession } from "./super-admin";
import { prisma } from "@/lib/db/client";
import { SUPER_ADMIN_ACTOR_ID } from "@/lib/rbac/actor";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike, TagLike } from "@/lib/rbac/permissions";
import { PERMISSIONS } from "@/lib/rbac/permissions";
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
    email: string;
    imageUrl: string | null;
    campusName: string | null;
  } | null;
}

function superAdminActor(): AdminActor {
  return {
    id: SUPER_ADMIN_ACTOR_ID,
    status: "ACTIVE",
    gender: null,
    campusId: null,
    isSuperAdmin: true,
    adminAssignmentId: null,
    roleLabel: "Super Administrator",
    assignments: [
      {
        roleId: "env-super-admin",
        roleKey: "SUPER_ADMIN",
        scopeType: "SYSTEM",
        campusId: null,
        unitId: null,
        familyId: null,
        dcgGroupId: null,
        genderScope: null,
        effectiveFrom: new Date(0),
        effectiveUntil: null,
        permissions: [...PERMISSIONS] as PermissionKey[],
      },
    ],
    tags: [],
  };
}

/**
 * Resolves the active administrative context. Super Administrator sessions are
 * environment-backed; member administrators must still have their Better Auth
 * session and the exact role assignment selected at admin login.
 */
export async function getAdminActor(): Promise<AdminActor | null> {
  const superSession = await getSuperAdminSession();
  if (superSession) return superAdminActor();

  const context = await getAdminContext();
  if (!context) return null;

  const session = await auth.api.getSession({ headers: await headers() });
  if (!session?.user?.id || session.user.id !== context.userId) return null;

  const [user, active] = await Promise.all([
    prisma.user.findUnique({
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
    assignments: [roleAssignment],
    tags,
    isSuperAdmin: false,
    adminAssignmentId: assignment.id,
    roleLabel: option.label,
  };
}

export async function getAdminSessionView(): Promise<AdminSessionView | null> {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (actor.isSuperAdmin) {
    return { actor, isSuperAdmin: true, roleLabel: actor.roleLabel, user: null };
  }
  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      name: true,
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
      email: user.email,
      imageUrl: user.photoFileId ? `/api/files/${user.photoFileId}` : null,
      campusName: user.campus?.name ?? null,
    },
  };
}
