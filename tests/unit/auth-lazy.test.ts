import { afterEach, describe, expect, it, vi } from "vitest";

describe("lazy authentication", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("imports the auth module without a database URL", async () => {
    vi.resetModules();
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("DATABASE_URL_POOLED", "");

    const { authForCampus } = await import("@/lib/auth/auth");
    expect(typeof authForCampus).toBe("function");
  });
});
