import { headers } from "next/headers";
import { authForCampus } from "./auth";
import { getCampusPrisma } from "@/lib/db/client";
import { getActiveCampusKeyOrNull } from "@/lib/db/campus-context";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike, TagLike } from "@/lib/rbac/permissions";

export async function getActiveAuthSession() {
  const campusKey = await getActiveCampusKeyOrNull();
  if (!campusKey) return null;
  const session = await authForCampus(campusKey).api.getSession({ headers: await headers() });
  if (!session?.user?.id) return null;
  return { session, campusKey };
}

/**
 * Checks both campus session cookies. Registration uses this so a browser
 * signed into one campus cannot silently create or activate another account.
 */
export async function getAnyAuthSession() {
  const requestHeaders = await headers();
  for (const campusKey of ["GK", "BOSSO"] as const) {
    const session = await authForCampus(campusKey).api.getSession({ headers: requestHeaders });
    if (session?.user?.id) return { session, campusKey };
  }
  return null;
}

/**
 * Resolves the server-side Actor for the current request through Better Auth.
 * The active campus selects both the session database and the profile database.
 */
export async function getCurrentActor(): Promise<Actor | null> {
  const active = await getActiveAuthSession();
  if (!active) return null;
  const { session, campusKey } = active;
  const db = getCampusPrisma(campusKey);

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    include: {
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
    campusKey,
    assignments,
    tags,
  };
}

export async function requireActor(): Promise<Actor> {
  const actor = await getCurrentActor();
  if (!actor) throw new Error("UNAUTHENTICATED");
  return actor;
}
