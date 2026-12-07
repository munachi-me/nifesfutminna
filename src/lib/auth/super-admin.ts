import { createHash, createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const SUPER_ADMIN_COOKIE = "nifes_super_admin";
export const SUPER_ADMIN_COOKIE_PATH = "/";
export const SUPER_ADMIN_SESSION_SECONDS = 8 * 60 * 60;

interface SuperAdminConfig {
  username: string;
  password: string;
}

interface SuperAdminPayload {
  v: 1;
  kind: "super-admin";
  sub: string;
  iat: number;
  exp: number;
  nonce: string;
}

function sessionSecret(): string {
  const value = process.env.BETTER_AUTH_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET must be set for administrator sessions");
  }
  return "development-only-secret-change-me";
}

export function getSuperAdminConfig(): SuperAdminConfig | null {
  const username = process.env.SAU?.trim();
  const password = process.env.SAP;
  if (!username || !password) return null;
  return { username, password };
}

export function isSuperAdminConfigured(): boolean {
  return getSuperAdminConfig() !== null;
}

function digest(value: string): Buffer {
  return createHash("sha256").update(value, "utf8").digest();
}

/**
 * Constant-time comparison. Hashing first keeps the comparison independent of
 * the supplied value's length, avoiding a timing side channel.
 */
export function verifySuperAdminCredentials(username: string, password: string): boolean {
  const config = getSuperAdminConfig();
  if (!config) return false;
  const usernameMatches = timingSafeEqual(digest(username), digest(config.username));
  const passwordMatches = timingSafeEqual(digest(password), digest(config.password));
  return usernameMatches && passwordMatches;
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createSuperAdminToken(now: number = Date.now()): string | null {
  const config = getSuperAdminConfig();
  if (!config) return null;
  const issuedAt = Math.floor(now / 1000);
  const payload: SuperAdminPayload = {
    v: 1,
    kind: "super-admin",
    sub: config.username,
    iat: issuedAt,
    exp: issuedAt + SUPER_ADMIN_SESSION_SECONDS,
    nonce: randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifySuperAdminToken(token: string | null | undefined, now: number = Date.now()): SuperAdminPayload | null {
  if (!token) return null;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = sign(encoded);
  if (signature.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SuperAdminPayload;
    if (payload.v !== 1 || payload.kind !== "super-admin" || typeof payload.sub !== "string") return null;
    if (!Number.isFinite(payload.exp) || payload.exp * 1000 <= now) return null;
    if (!Number.isFinite(payload.iat) || payload.iat * 1000 > now + 60_000) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setSuperAdminSession(): Promise<boolean> {
  const token = createSuperAdminToken();
  if (!token) return false;
  const jar = await cookies();
  jar.set(SUPER_ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: SUPER_ADMIN_COOKIE_PATH,
    maxAge: SUPER_ADMIN_SESSION_SECONDS,
  });
  return true;
}

export async function getSuperAdminSession(now: number = Date.now()): Promise<SuperAdminPayload | null> {
  const config = getSuperAdminConfig();
  if (!config) return null;
  const jar = await cookies();
  const payload = verifySuperAdminToken(jar.get(SUPER_ADMIN_COOKIE)?.value, now);
  if (!payload || payload.sub !== config.username) return null;
  return payload;
}

export async function clearSuperAdminSession(): Promise<void> {
  const jar = await cookies();
  jar.set(SUPER_ADMIN_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: SUPER_ADMIN_COOKIE_PATH,
    maxAge: 0,
  });
}
