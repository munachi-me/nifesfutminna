import { headers } from "next/headers";
import { allCampusPrismas, getCampusPrisma } from "@/lib/db/client";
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

async function allCampusOptions(): Promise<CampusOption[]> {
  const entries = await Promise.all(
    allCampusPrismas().map(async ({ key, db }) => {
      const rows = await db.campus.findMany({
        select: { id: true, key: true, name: true },
        orderBy: { sortOrder: "asc" },
      });
      return rows.map((row) => ({ ...row, owner: key }));
    }),
  );
  const byKey = new Map<string, CampusOption>();
  for (const row of entries.flat()) {
    const existing = byKey.get(row.key);
    // Prefer the campus row from the database that owns that campus.
    if (!existing || row.owner === row.key) {
      byKey.set(row.key, { id: row.id, key: row.key, name: row.name });
    }
  }
  const order = { GK: 0, BOSSO: 1 } as const;
  return [...byKey.values()].sort(
    (a, b) => (order[a.key as keyof typeof order] ?? 99) - (order[b.key as keyof typeof order] ?? 99),
  );
}

/**
 * Resolves every campus an actor may operate in for the supplied permissions.
 * Campus-scoped, unit-scoped and family-scoped assignments all contribute.
 */
export async function allowedCampusIds(actor: Actor, permissions: readonly PermissionKey[]): Promise<string[]> {
  if (actor.isSuperAdmin || can(actor, "system:manage", {})) {
    return (await allCampusOptions()).map((campus) => campus.id);
  }

  const ids = new Set(campusIdsFor(actor, permissions));
  if (!actor.campusKey) return [...ids];
  const db = getCampusPrisma(actor.campusKey);
  const unitIds = actor.assignments
    .filter((assignment) => assignment.scopeType === "UNIT" && assignment.unitId && assignment.permissions.some((p) => permissions.includes(p)))
    .map((assignment) => assignment.unitId as string);
  if (unitIds.length > 0) {
    const units = await db.unit.findMany({ where: { id: { in: unitIds } }, select: { campusId: true } });
    for (const unit of units) ids.add(unit.campusId);
  }
  const familyIds = familyIdsFor(actor, permissions);
  if (familyIds.length > 0) {
    const families = await db.campusFamily.findMany({ where: { id: { in: familyIds } }, select: { campusId: true } });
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
    const groups = await db.dcgGroup.findMany({
      where: { id: { in: dcgGroupIds } },
      select: { campusId: true },
    });
    for (const group of groups) ids.add(group.campusId);
  }
  return [...ids];
}

async function campusKeyFromWorkspace(): Promise<"GK" | "BOSSO" | null> {
  try {
    const basePath = (await headers()).get("x-nifes-base-path") ?? "";
    const key = /^\/(?:super-admin\/campuses|admin\/campuses?)\/([^/]+)/.exec(basePath)?.[1]?.toUpperCase();
    return key === "GK" || key === "BOSSO" ? key : null;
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
  const all = await allCampusOptions();
  const workspaceKey = await campusKeyFromWorkspace();
  const system = actor.isSuperAdmin || can(actor, "system:manage", {});

  if (system) {
    const effectiveKey = workspaceKey ?? requestedKey?.toUpperCase() ?? all[0]?.key ?? null;
    const selected = effectiveKey
      ? all.find((campus) => campus.key.toUpperCase() === effectiveKey) ?? null
      : null;
    return { campuses: all, selected, canSwitch: true };
  }

  const ids = await allowedCampusIds(actor, permissions);
  const campuses = all.filter((campus) => ids.includes(campus.id));
  // An ordinary campus workspace is authoritative. A query-string campus can
  // never move the administrator into another campus database.
  const selected = workspaceKey
    ? campuses.find((campus) => campus.key.toUpperCase() === workspaceKey) ?? null
    : campuses[0] ?? null;
  return { campuses, selected, canSwitch: false };
}
