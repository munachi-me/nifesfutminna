import { headers } from "next/headers";
import type { Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { CAMPUS_CONTEXT_HEADER, normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { campusOwners, type CampusOwner } from "@/lib/db/campus-owner";

export interface SuperAdminCampusScope {
  key: CampusKey | null;
  all: boolean;
  owners: CampusOwner[];
}

/**
 * Resolves the Super Administrator's explicit campus context. A route segment
 * wins over a query parameter; absent both means All Campuses. The middleware
 * deliberately does not set this header for the All Campuses default.
 */
export async function superAdminCampusScope(requestedKey?: string | null): Promise<SuperAdminCampusScope> {
  const headerStore = await headers();
  const key = normalizeCampusKey(headerStore.get(CAMPUS_CONTEXT_HEADER)) ?? normalizeCampusKey(requestedKey);
  const owners = await campusOwners();
  if (!key) return { key: null, all: true, owners };
  return { key, all: false, owners: owners.filter((owner) => owner.key === key) };
}

export async function scopedCount(
  scope: SuperAdminCampusScope,
  run: (db: PrismaClient, campusId: string) => Promise<number>,
): Promise<number> {
  const counts = await Promise.all(scope.owners.map((owner) => run(owner.db, owner.campusId)));
  return counts.reduce((total, count) => total + count, 0);
}

export async function scopedFindMany<T>(
  scope: SuperAdminCampusScope,
  run: (db: PrismaClient, campusId: string, key: CampusKey) => Promise<T[]>,
  options: { sort?: (a: T, b: T) => number; take?: number } = {},
): Promise<T[]> {
  const rows = await Promise.all(scope.owners.map((owner) => run(owner.db, owner.campusId, owner.key)));
  let items = rows.flat();
  if (options.sort) items.sort(options.sort);
  if (options.take !== undefined) items = items.slice(0, options.take);
  return items;
}

/**
 * System-wide models (audit, email, alerts, storage snapshots) are not owned
 * by a campus. Query them once; running a campus loop duplicates the same row
 * and inflates counts.
 */
export async function globalCount(run: (db: PrismaClient) => Promise<number>): Promise<number> {
  return run(prisma);
}

export async function globalFindMany<T>(
  run: (db: PrismaClient) => Promise<T[]>,
  options: { sort?: (a: T, b: T) => number; take?: number } = {},
): Promise<T[]> {
  let items = await run(prisma);
  if (options.sort) items.sort(options.sort);
  if (options.take !== undefined) items = items.slice(0, options.take);
  return items;
}

/** Campus-scoped relation filter for global tables such as RoleAssignment. */
export function campusRelationWhere(key: CampusKey | null): Prisma.RoleAssignmentWhereInput {
  if (!key) return {};
  return {
    OR: [
      { campus: { key } },
      { unit: { campus: { key } } },
      { family: { campus: { key } } },
      { dcgGroup: { campus: { key } } },
    ],
  };
}
