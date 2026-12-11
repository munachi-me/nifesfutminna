import type { PrismaClient } from "@prisma/client";
import { prisma } from "./client";
import { normalizeCampusKey, type CampusKey } from "./campus-constants";

export interface CampusOwner {
  key: CampusKey;
  db: PrismaClient;
  campusId: string;
  campusName: string;
}

/** Resolves each canonical campus from the single application database. */
export async function campusOwners(): Promise<CampusOwner[]> {
  const campuses = await prisma.campus.findMany({
    select: { id: true, key: true, name: true },
    orderBy: { sortOrder: "asc" },
  });
  return campuses.flatMap((campus) => {
    const key = normalizeCampusKey(campus.key);
    return key ? [{ key, db: prisma, campusId: campus.id, campusName: campus.name }] : [];
  });
}

export async function sumOwnerCounts(
  run: (owner: CampusOwner) => Promise<number>,
): Promise<number> {
  const owners = await campusOwners();
  const counts = await Promise.all(owners.map(run));
  return counts.reduce((total, count) => total + count, 0);
}
