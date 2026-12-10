import type { PrismaClient } from "@prisma/client";
import { allCampusPrismas } from "./client";
import { compareCampuses } from "@/lib/campuses";

/**
 * Public pages read explicitly from both independent campus databases. These
 * helpers never write and never fall back: a failed campus is surfaced to the
 * caller rather than silently replaced by the other campus.
 */
export async function findManyAcross<T>(
  run: (db: PrismaClient) => Promise<T[]>,
  options: { sort?: (a: T, b: T) => number; take?: number; dedupeBy?: (item: T) => string } = {},
): Promise<T[]> {
  const results = await Promise.all(allCampusPrismas().map(({ db }) => run(db)));
  let items = results.flat();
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
  const results = await Promise.all(allCampusPrismas().map(({ db }) => run(db)));
  for (const item of results) {
    if (item !== null) return item;
  }
  return null;
}

export async function countAcross(run: (db: PrismaClient) => Promise<number>): Promise<number> {
  const results = await Promise.all(allCampusPrismas().map(({ db }) => run(db)));
  return results.reduce((total, value) => total + value, 0);
}

/** Counts unique record ids so a legacy duplicate row is not counted twice. */
export async function countDistinctAcross(
  run: (db: PrismaClient) => Promise<Array<{ id: string }>>,
): Promise<number> {
  const results = await Promise.all(allCampusPrismas().map(({ db }) => run(db)));
  return new Set(results.flat().map((row) => row.id)).size;
}

/** Merges campus rows, preferring the database that owns each campus. */
export async function findCampusRowsAcross<T extends { key: string }>(
  run: (db: PrismaClient) => Promise<T[]>,
): Promise<T[]> {
  const entries = await Promise.all(
    allCampusPrismas().map(async ({ key, db }) => (await run(db)).map((item) => ({ item, owner: key }))),
  );
  const byKey = new Map<string, T>();
  for (const row of entries.flat()) {
    if (!byKey.has(row.item.key) || row.owner === row.item.key) byKey.set(row.item.key, row.item);
  }
  return [...byKey.values()].sort(compareCampuses);
}
