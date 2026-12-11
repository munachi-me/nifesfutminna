import { PrismaClient } from "@prisma/client";

export { CAMPUS_KEYS, normalizeCampusKey, type CampusKey } from "./campus-constants";

const globalForPrisma = globalThis as unknown as {
  prisma?: PrismaClient;
};

export class DatabaseConfigurationError extends Error {
  constructor(variable: string) {
    super(`Database configuration is incomplete: ${variable} is not set.`);
    this.name = "DatabaseConfigurationError";
  }
}

function createClient(): PrismaClient {
  const url = process.env.DATABASE_URL_POOLED ?? process.env.DATABASE_URL;
  if (!url) throw new DatabaseConfigurationError("DATABASE_URL_POOLED or DATABASE_URL");
  return new PrismaClient({
    datasources: { db: { url } },
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  });
}

let prismaClient: PrismaClient | undefined = globalForPrisma.prisma;

function getPrismaClient(): PrismaClient {
  if (!prismaClient) {
    prismaClient = createClient();
    if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prismaClient;
  }
  return prismaClient;
}

/**
 * One canonical PostgreSQL database for both campuses. Campus identity lives
 * on records, never in a second connection or a request-routed client.
 *
 * The proxy defers client construction until the first query so Next.js can
 * collect route metadata at build time without a database URL.
 */
export const prisma = new Proxy({} as PrismaClient, {
  get(_target, property) {
    const client = getPrismaClient();
    const value = Reflect.get(client, property);
    return typeof value === "function" ? value.bind(client) : value;
  },
});
