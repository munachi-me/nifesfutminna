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
  if (!url) throw new DatabaseConfigurationError("DATABASE_URL");
  return new PrismaClient({
    datasources: { db: { url } },
    transactionOptions: { maxWait: 10_000, timeout: 15_000 },
  });
}

/**
 * One canonical PostgreSQL database for both campuses. Campus identity lives
 * on records, never in a second connection or a request-routed client.
 */
export const prisma = globalForPrisma.prisma ?? createClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}
