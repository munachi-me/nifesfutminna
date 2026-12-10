import { headers } from "next/headers";
import type { PrismaClient } from "@prisma/client";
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
