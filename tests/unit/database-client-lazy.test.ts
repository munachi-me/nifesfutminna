import { afterEach, describe, expect, it, vi } from "vitest";

describe("lazy database client", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("imports without a database URL and fails only when a query is attempted", async () => {
    const globalStore = globalThis as unknown as { prisma?: unknown };
    const cached = globalStore.prisma;
    delete globalStore.prisma;
    vi.resetModules();
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_POOLED", "");

    const { prisma, DatabaseConfigurationError } = await import("@/lib/db/client");
    expect(() => prisma.user).toThrow(DatabaseConfigurationError);

    if (cached) globalStore.prisma = cached;
  });
});
