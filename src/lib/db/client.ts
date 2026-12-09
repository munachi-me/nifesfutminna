import { PrismaClient } from "@prisma/client";
import { getActiveCampusKey } from "./campus-context";
import { normalizeCampusKey, type CampusKey } from "./campus-constants";

export { CAMPUS_KEYS, normalizeCampusKey, type CampusKey } from "./campus-constants";

const globalForPrisma = globalThis as unknown as {
  gkPrisma?: PrismaClient;
  bossoPrisma?: PrismaClient;
};

export class DatabaseConfigurationError extends Error {
  constructor(variable: string) {
    super(`Database configuration is incomplete: ${variable} is not set.`);
    this.name = "DatabaseConfigurationError";
  }
}

export class InvalidCampusError extends Error {
  constructor(value: string) {
    super(`Invalid campus identifier: ${value}`);
    this.name = "InvalidCampusError";
  }
}

function createClient(url: string): PrismaClient {
  return new PrismaClient({
    datasources: { db: { url } },
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  });
}

function lazyClient(variable: "DATABASE_URL_POOLED_A" | "DATABASE_URL_POOLED_B"): PrismaClient {
  let client: PrismaClient | undefined;
  const resolve = (): PrismaClient => {
    if (client) return client;
    const url = process.env[variable];
    if (!url) throw new DatabaseConfigurationError(variable);
    client = createClient(url);
    return client;
  };

  // A lazy proxy keeps build-time imports safe when a deployment has not yet
  // supplied both campus URLs. The first real query fails loudly if missing.
  return new Proxy({} as PrismaClient, {
    get(_target, property: string | symbol) {
      if (typeof property !== "string" || property === "then") return undefined;
      if (property.startsWith("$")) {
        return (...args: unknown[]) => {
          const db = resolve() as unknown as Record<string, ((...inner: unknown[]) => unknown) | undefined>;
          const fn = db[property];
          if (!fn) throw new Error(`Unsupported Prisma method: ${property}`);
          return fn.call(db, ...args);
        };
      }
      return new Proxy({}, {
        get(_delegate, method: string | symbol) {
          if (typeof method !== "string") return undefined;
          return (...args: unknown[]) => {
            const db = resolve() as unknown as Record<string, Record<string, ((...inner: unknown[]) => unknown) | undefined> | undefined>;
            const delegate = db[property];
            const fn = delegate?.[method];
            if (!fn) throw new Error(`Unsupported Prisma delegate: ${property}.${method}`);
            return fn.call(delegate, ...args);
          };
        },
      });
    },
  }) as PrismaClient;
}

export const gkPrisma = globalForPrisma.gkPrisma ?? lazyClient("DATABASE_URL_POOLED_A");
export const bossoPrisma = globalForPrisma.bossoPrisma ?? lazyClient("DATABASE_URL_POOLED_B");

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.gkPrisma = gkPrisma;
  globalForPrisma.bossoPrisma = bossoPrisma;
}

export function getCampusPrisma(campus: CampusKey | string): PrismaClient {
  const key = normalizeCampusKey(campus);
  if (!key) throw new InvalidCampusError(String(campus));
  return key === "GK" ? gkPrisma : bossoPrisma;
}

export function allCampusPrismas(): ReadonlyArray<{ key: CampusKey; db: PrismaClient }> {
  return [
    { key: "GK", db: gkPrisma },
    { key: "BOSSO", db: bossoPrisma },
  ];
}

/**
 * Request-scoped compatibility client. Existing feature code can keep using
 * `prisma`; every query is routed to the single campus established by
 * middleware or an explicit runWithCampus scope. It never falls back.
 */
const routedClient = new Proxy({} as PrismaClient, {
  get(_target, property: string | symbol) {
    if (typeof property !== "string" || property === "then") return undefined;
    if (property === "$transaction") {
      return async (work: unknown, options?: unknown) => {
        const db = getCampusPrisma(await getActiveCampusKey());
        if (typeof work !== "function") {
          throw new Error("Campus-routed transactions must use the callback form.");
        }
        return db.$transaction(work as never, options as never);
      };
    }
    if (property.startsWith("$")) {
      return async (...args: unknown[]) => {
        const db = getCampusPrisma(await getActiveCampusKey()) as unknown as Record<string, ((...inner: unknown[]) => unknown) | undefined>;
        const fn = db[property];
        if (!fn) throw new Error(`Unsupported Prisma method: ${property}`);
        return fn.call(db, ...args);
      };
    }
    return new Proxy({}, {
      get(_delegate, method: string | symbol) {
        if (typeof method !== "string") return undefined;
        return async (...args: unknown[]) => {
          const db = getCampusPrisma(await getActiveCampusKey()) as unknown as Record<string, Record<string, ((...inner: unknown[]) => unknown) | undefined> | undefined>;
          const delegate = db[property];
          const fn = delegate?.[method];
          if (!fn) throw new Error(`Unsupported Prisma delegate: ${property}.${method}`);
          return fn.call(delegate, ...args);
        };
      },
    });
  },
});

export const prisma = routedClient;
