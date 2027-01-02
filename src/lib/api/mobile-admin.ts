import type { Actor } from "@/lib/rbac/authorize";
import { can, campusIdsFor, familyIdsFor, isEffective, unitIdsFor } from "@/lib/rbac/authorize";
import { prisma } from "@/lib/db/client";
import type { MobileScopeOption } from "@nifes/contracts";

export function permissionScope(actor: Actor, permission: string) {
  const scopes = actor.assignments.filter(
    (assignment) => isEffective(assignment) && assignment.permissions.includes(permission as never),
  );
  return {
    all: actor.isSuperAdmin === true || scopes.some((scope) => scope.scopeType === "SYSTEM") || can(actor, permission as never, {}),
    campusIds: scopes.filter((scope) => scope.scopeType === "CAMPUS" && scope.campusId).map((scope) => scope.campusId as string),
    unitIds: scopes.filter((scope) => scope.scopeType === "UNIT" && scope.unitId).map((scope) => scope.unitId as string),
    familyIds: scopes.filter((scope) => scope.scopeType === "FAMILY" && scope.familyId).map((scope) => scope.familyId as string),
    dcgGroupIds: scopes.filter((scope) => scope.scopeType === "DCG" && scope.dcgGroupId).map((scope) => scope.dcgGroupId as string),
  };
}

export interface MobileAdminScopeOptions {
  campuses: MobileScopeOption[];
  units: MobileScopeOption[];
  families: MobileScopeOption[];
  dcgGroups: MobileScopeOption[];
}

export async function mobileAdminScopeOptions(actor: Actor, permission: string): Promise<MobileAdminScopeOptions> {
  const scope = permissionScope(actor, permission);
  const campusIds = campusIdsFor(actor, [permission as never]);
  const unitIds = unitIdsFor(actor, [permission as never]);
  const familyIds = familyIdsFor(actor, [permission as never]);

  const [units, families] = await Promise.all([
    prisma.unit.findMany({
      where: {
        isActive: true,
        ...(scope.all ? {} : { OR: [...(unitIds.length ? [{ id: { in: unitIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] }),
      },
      select: { id: true, name: true, campusId: true, campus: { select: { key: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: {
        isActive: true,
        ...(scope.all ? {} : { OR: [...(familyIds.length ? [{ id: { in: familyIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] }),
      },
      select: { id: true, academicLevel: true, campusId: true, identity: { select: { name: true } }, campus: { select: { key: true } } },
      orderBy: { academicLevel: "asc" },
    }),
  ]);

  const relatedCampusIds = [...new Set([...campusIds, ...units.map((unit) => unit.campusId), ...families.map((family) => family.campusId)])];
  const [campuses, dcgGroups] = await Promise.all([
    prisma.campus.findMany({
      where: scope.all ? {} : { id: { in: relatedCampusIds.length ? relatedCampusIds : ["none"] } },
      select: { id: true, key: true, name: true },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.dcgGroup.findMany({
      where: { isActive: true, ...(scope.all ? {} : { campusId: { in: relatedCampusIds.length ? relatedCampusIds : ["none"] } }) },
      select: { id: true, name: true, campus: { select: { key: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return {
    campuses: campuses.map((campus) => ({ id: campus.id, name: `${campus.key} Campus` })),
    units: units.map((unit) => ({ id: unit.id, name: `${unit.name} · ${unit.campus.key}` })),
    families: families.map((family) => ({ id: family.id, name: `${family.identity.name} · ${family.academicLevel}L · ${family.campus.key}` })),
    dcgGroups: dcgGroups.map((group) => ({ id: group.id, name: `${group.name} · ${group.campus.key}` })),
  };
}

export function announcementAudiences(actor: Actor): string[] {
  if (actor.isSuperAdmin || can(actor, "announcements:manage", {})) {
    return ["CAMPUS", "PUBLIC", "UNIT", "FAMILY", "DCG", "DCG_ALL", "ALL_MEMBERS", "BOTH_CAMPUSES"];
  }
  const audiences: string[] = [];
  if (campusIdsFor(actor, ["announcements:manage"]).length) audiences.push("CAMPUS", "PUBLIC", "DCG");
  if (unitIdsFor(actor, ["announcements:manage"]).length) audiences.push("UNIT");
  if (familyIdsFor(actor, ["announcements:manage"]).length) audiences.push("FAMILY");
  if (can(actor, "dcg:content.manage", {})) audiences.push("DCG_ALL");
  return audiences;
}
