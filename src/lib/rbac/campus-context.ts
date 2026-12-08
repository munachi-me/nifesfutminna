import { headers } from "next/headers";
import { prisma } from "@/lib/db/client";
import {
  can,
  campusIdsFor,
  familyIdsFor,
  type Actor,
} from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";

export interface CampusOption {
  id: string;
  key: string;
  name: string;
}

export interface CampusContext {
  campuses: CampusOption[];
  selected: CampusOption | null;
  canSwitch: boolean;
}

/**
 * Resolves every campus an actor may operate in for the supplied permissions.
 * Campus-scoped, unit-scoped and family-scoped assignments all contribute.
 */
export async function allowedCampusIds(actor: Actor, permissions: readonly PermissionKey[]): Promise<string[]> {
  if (actor.isSuperAdmin || can(actor, "system:manage", {})) {
    return (await prisma.campus.findMany({ select: { id: true } })).map((campus) => campus.id);
  }

  const ids = new Set(campusIdsFor(actor, permissions));
  const unitIds = actor.assignments
    .filter((assignment) => assignment.scopeType === "UNIT" && assignment.unitId && assignment.permissions.some((p) => permissions.includes(p)))
    .map((assignment) => assignment.unitId as string);
  if (unitIds.length > 0) {
    const units = await prisma.unit.findMany({ where: { id: { in: unitIds } }, select: { campusId: true } });
    for (const unit of units) ids.add(unit.campusId);
  }
  const familyIds = familyIdsFor(actor, permissions);
  if (familyIds.length > 0) {
    const families = await prisma.campusFamily.findMany({ where: { id: { in: familyIds } }, select: { campusId: true } });
    for (const family of families) ids.add(family.campusId);
  }
  const dcgGroupIds = actor.assignments
    .filter(
      (assignment) =>
        assignment.scopeType === "DCG" &&
        assignment.dcgGroupId &&
        assignment.permissions.some((permission) => permissions.includes(permission)),
    )
    .map((assignment) => assignment.dcgGroupId as string);
  if (dcgGroupIds.length > 0) {
    const groups = await prisma.dcgGroup.findMany({
      where: { id: { in: dcgGroupIds } },
      select: { campusId: true },
    });
    for (const group of groups) ids.add(group.campusId);
  }
  return [...ids];
}

async function campusKeyFromWorkspace(): Promise<string | null> {
  try {
    const basePath = (await headers()).get("x-nifes-base-path") ?? "";
    return /^\/(?:super-admin\/campuses|admin\/campus)\/([^/]+)/.exec(basePath)?.[1] ?? null;
  } catch {
    return null;
  }
}

/** Resolves the selected campus without ever accepting an unauthorized key. */
export async function resolveCampusContext(
  actor: Actor,
  permissions: readonly PermissionKey[],
  requestedKey?: string | null,
): Promise<CampusContext> {
  const ids = await allowedCampusIds(actor, permissions);
  const campuses = await prisma.campus.findMany({
    where: { id: { in: ids.length > 0 ? ids : ["none"] } },
    select: { id: true, key: true, name: true },
    orderBy: { sortOrder: "asc" },
  });
  const effectiveKey = requestedKey ?? (await campusKeyFromWorkspace());
  const requested = effectiveKey
    ? campuses.find((campus) => campus.key.toLowerCase() === effectiveKey.toLowerCase())
    : null;
  const canSwitch =
    campuses.length > 1 &&
    (actor.isSuperAdmin || can(actor, "system:manage", {}) || campusIdsFor(actor, permissions).length > 1);
  return { campuses, selected: requested ?? campuses[0] ?? null, canSwitch };
}
