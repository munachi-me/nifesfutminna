import { describe, expect, it } from "vitest";
import { checkLoginRateLimit, recordFailedLogin, MAX_ATTEMPTS } from "@/lib/auth/rate-limit";

describe("login rate limiting (spec 10.3)", () => {
  it("allows normal login attempts", () => {
    expect(checkLoginRateLimit("a@x.test").allowed).toBe(true);
  });
  it("applies progressive delay after max attempts, not permanent lockout", () => {
    const t0 = 1_000_000;
    for (let i = 0; i < MAX_ATTEMPTS; i++) recordFailedLogin("b@x.test", t0 + i * 1000);
    const blocked = checkLoginRateLimit("b@x.test", t0 + 60_000);
    expect(blocked.allowed).toBe(false);
    expect(blocked.delayMs).toBeGreaterThan(0);
    // window expires -> access restored (no permanent lockout)
    expect(checkLoginRateLimit("b@x.test", t0 + 16 * 60_000).allowed).toBe(true);
  });
});
