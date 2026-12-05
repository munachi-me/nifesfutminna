import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  createSuperAdminToken,
  getSuperAdminConfig,
  isSuperAdminConfigured,
  verifySuperAdminCredentials,
  verifySuperAdminToken,
} from "@/lib/auth/super-admin";
import {
  createAdminContextToken,
  verifyAdminContextToken,
} from "@/lib/auth/admin-context";
import { adminLoginRateLimitKey } from "@/lib/auth/admin-login-rate-limit";

const ORIGINAL = {
  SAU: process.env.SAU,
  SAP: process.env.SAP,
  SECRET: process.env.BETTER_AUTH_SECRET,
};

beforeEach(() => {
  process.env.SAU = "qa-super";
  process.env.SAP = "qa-password";
  process.env.BETTER_AUTH_SECRET = "qa-session-secret";
});

afterEach(() => {
  for (const [key, value] of Object.entries({ SAU: ORIGINAL.SAU, SAP: ORIGINAL.SAP, BETTER_AUTH_SECRET: ORIGINAL.SECRET })) {
    if (value === undefined) delete process.env[key];
    else process.env[key] = value;
  }
});

describe("super administrator environment authentication", () => {
  it("is disabled unless both environment values are present", () => {
    expect(isSuperAdminConfigured()).toBe(true);
    expect(getSuperAdminConfig()).toEqual({ username: "qa-super", password: "qa-password" });
    delete process.env.SAP;
    expect(isSuperAdminConfigured()).toBe(false);
    expect(getSuperAdminConfig()).toBeNull();
    expect(verifySuperAdminCredentials("qa-super", "qa-password")).toBe(false);
    expect(createSuperAdminToken()).toBeNull();
  });

  it("accepts only exact credentials", () => {
    expect(verifySuperAdminCredentials("qa-super", "qa-password")).toBe(true);
    expect(verifySuperAdminCredentials("QA-SUPER", "qa-password")).toBe(false);
    expect(verifySuperAdminCredentials("qa-super", "wrong")).toBe(false);
    expect(verifySuperAdminCredentials("", "")).toBe(false);
  });

  it("signs, verifies and expires a super administrator token", () => {
    const now = 1_800_000_000_000;
    const token = createSuperAdminToken(now);
    expect(token).toBeTruthy();
    const payload = verifySuperAdminToken(token, now);
    expect(payload?.sub).toBe("qa-super");
    expect(payload?.exp).toBe(Math.floor(now / 1000) + 8 * 60 * 60);
    expect(verifySuperAdminToken(token, now + 8 * 60 * 60 * 1000 + 1)).toBeNull();
    expect(verifySuperAdminToken(`${token}x`, now)).toBeNull();
    expect(verifySuperAdminToken(null, now)).toBeNull();
  });

  it("rejects a token signed with a different secret", () => {
    const now = 1_800_000_000_000;
    const token = createSuperAdminToken(now)!;
    process.env.BETTER_AUTH_SECRET = "another-secret";
    expect(verifySuperAdminToken(token, now)).toBeNull();
  });
});

describe("member administrator context token", () => {
  it("binds the token to the member and selected assignment", () => {
    const now = 1_800_000_000_000;
    const token = createAdminContextToken("user-1", "assignment-1", now);
    const payload = verifyAdminContextToken(token, now);
    expect(payload).toMatchObject({ userId: "user-1", assignmentId: "assignment-1", kind: "member-admin" });
    expect(verifyAdminContextToken(token, now + 8 * 60 * 60 * 1000 + 1)).toBeNull();
    expect(verifyAdminContextToken(`${token}tampered`, now)).toBeNull();
  });

  it("does not accept a super administrator token as a member admin context", () => {
    const now = 1_800_000_000_000;
    const token = createSuperAdminToken(now)!;
    expect(verifyAdminContextToken(token, now)).toBeNull();
  });
});

describe("admin login rate-limit keys", () => {
  it("hashes identifiers and separates flows", () => {
    const key = adminLoginRateLimitKey("member", "Member@Example.com", "203.0.113.10");
    expect(key).not.toContain("member@example.com");
    expect(key).toBe(adminLoginRateLimitKey("member", "member@example.com", "203.0.113.10"));
    expect(key).not.toBe(adminLoginRateLimitKey("member", "member@example.com", "203.0.113.11"));
    expect(key).not.toBe(adminLoginRateLimitKey("super", "member@example.com", "203.0.113.10"));
  });
});
