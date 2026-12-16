import { headers } from "next/headers";
import { auth } from "./auth";
import { prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { getActiveCampusKeyOrNull } from "@/lib/db/campus-context";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike, TagLike } from "@/lib/rbac/permissions";

async function sessionWithCampus() {
  // Read request headers first so Next.js marks the route dynamic before
  // Better Auth is constructed during build-time prerendering.
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { campus: { select: { key: true } } },
  });
  const campusKey =
    normalizeCampusKey(user?.campus?.key) ?? (await getActiveCampusKeyOrNull());
  return { session, campusKey };
}

export async function getActiveAuthSession() {
  return sessionWithCampus();
}

/** One canonical session now serves both campuses. */
export async function getAnyAuthSession() {
  return sessionWithCampus();
}

/**
 * Resolves the server-side Actor for the current request through Better Auth.
 * The member's home campus is organisational attribution, not a database
 * selector.
 */
export async function getCurrentActor(): Promise<Actor | null> {
  const active = await sessionWithCampus();
  if (!active) return null;
  const { session } = active;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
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
    campusKey: normalizeCampusKey(user.campus?.key) ?? active.campusKey,
    assignments,
    tags,
  };
}

export async function requireActor(): Promise<Actor> {
  const actor = await getCurrentActor();
  if (!actor) throw new Error("UNAUTHENTICATED");
  return actor;
}

/** Server-side gate for member-only endpoints and server actions. */
export async function getMemberPortalAccess(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      emailVerified: true,
      onboardingCompletedAt: true,
      photoFileId: true,
    },
  });
}
