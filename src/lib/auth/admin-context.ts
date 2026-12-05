import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";

export const ADMIN_CONTEXT_COOKIE = "nifes_admin_context";
export const ADMIN_CONTEXT_SECONDS = 8 * 60 * 60;

export interface AdminContextPayload {
  v: 1;
  kind: "member-admin";
  userId: string;
  assignmentId: string;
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

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createAdminContextToken(
  userId: string,
  assignmentId: string,
  now: number = Date.now(),
): string {
  const issuedAt = Math.floor(now / 1000);
  const payload: AdminContextPayload = {
    v: 1,
    kind: "member-admin",
    userId,
    assignmentId,
    iat: issuedAt,
    exp: issuedAt + ADMIN_CONTEXT_SECONDS,
    nonce: randomUUID(),
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyAdminContextToken(
  token: string | null | undefined,
  now: number = Date.now(),
): AdminContextPayload | null {
  if (!token) return null;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = sign(encoded);
  if (signature.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as AdminContextPayload;
    if (payload.v !== 1 || payload.kind !== "member-admin") return null;
    if (typeof payload.userId !== "string" || typeof payload.assignmentId !== "string") return null;
    if (!Number.isFinite(payload.exp) || payload.exp * 1000 <= now) return null;
    if (!Number.isFinite(payload.iat) || payload.iat * 1000 > now + 60_000) return null;
    return payload;
  } catch {
    return null;
  }
}

export async function setAdminContext(userId: string, assignmentId: string): Promise<void> {
  const jar = await cookies();
  jar.set(ADMIN_CONTEXT_COOKIE, createAdminContextToken(userId, assignmentId), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge: ADMIN_CONTEXT_SECONDS,
  });
}

export async function getAdminContext(now: number = Date.now()): Promise<AdminContextPayload | null> {
  const jar = await cookies();
  return verifyAdminContextToken(jar.get(ADMIN_CONTEXT_COOKIE)?.value, now);
}

export async function clearAdminContext(): Promise<void> {
  const jar = await cookies();
  jar.delete(ADMIN_CONTEXT_COOKIE);
}
