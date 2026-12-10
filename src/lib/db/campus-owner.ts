import type { PrismaClient } from "@prisma/client";
import { allCampusPrismas } from "./client";
import type { CampusKey } from "./campus-constants";

export interface CampusOwner {
  key: CampusKey;
  db: PrismaClient;
  campusId: string;
  campusName: string;
}

/**
 * Resolves each campus from the database that owns it. A legacy copy of a
 * campus row in another database must never be counted as a second campus.
 */
export async function campusOwners(): Promise<CampusOwner[]> {
  const rows = await Promise.all(
    allCampusPrismas().map(async ({ key, db }) => {
      const campus = await db.campus.findUnique({
        where: { key },
        select: { id: true, name: true },
      });
      return campus ? { key, db, campusId: campus.id, campusName: campus.name } : null;
    }),
  );
  return rows.filter((row): row is CampusOwner => row !== null);
}

export async function sumOwnerCounts(
  run: (owner: CampusOwner) => Promise<number>,
): Promise<number> {
  const owners = await campusOwners();
  const counts = await Promise.all(owners.map(run));
  return counts.reduce((total, count) => total + count, 0);
}
