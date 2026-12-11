import type { PrismaClient } from "@prisma/client";
import { prisma } from "./client";
import { compareCampuses } from "@/lib/campuses";

/**
 * Cross-campus reads now run once against the canonical database. Campus
 * identity is carried on records, so there is no second database to merge.
 */
export async function findManyAcross<T>(
  run: (db: PrismaClient) => Promise<T[]>,
  options: { sort?: (a: T, b: T) => number; take?: number; dedupeBy?: (item: T) => string } = {},
): Promise<T[]> {
  let items = await run(prisma);
  if (options.dedupeBy) {
    const seen = new Set<string>();
    items = items.filter((item) => {
      const key = options.dedupeBy!(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (options.sort) items.sort(options.sort);
  if (options.take !== undefined) items = items.slice(0, options.take);
  return items;
}

export async function findFirstAcross<T>(run: (db: PrismaClient) => Promise<T | null>): Promise<T | null> {
  return run(prisma);
}

export async function countAcross(run: (db: PrismaClient) => Promise<number>): Promise<number> {
  return run(prisma);
}

/** Counts unique record ids so a legacy duplicate row is not counted twice. */
export async function countDistinctAcross(
  run: (db: PrismaClient) => Promise<Array<{ id: string }>>,
): Promise<number> {
  return new Set((await run(prisma)).map((row) => row.id)).size;
}

/** Returns campus rows once, ordered consistently. */
export async function findCampusRowsAcross<T extends { key: string }>(
  run: (db: PrismaClient) => Promise<T[]>,
): Promise<T[]> {
  return (await run(prisma)).sort(compareCampuses);
}
