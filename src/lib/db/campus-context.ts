import { AsyncLocalStorage } from "node:async_hooks";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import {
  ACTIVE_CAMPUS_COOKIE,
  CAMPUS_ROUTE_HEADER,
  CAMPUS_TOKEN_HEADER,
  normalizeCampusKey,
  type CampusKey,
} from "./campus-constants";

const ACTIVE_CAMPUS_SECONDS = 7 * 24 * 60 * 60;
const campusStore = new AsyncLocalStorage<CampusKey>();

interface ActiveCampusPayload {
  v: 1;
  key: CampusKey;
  iat: number;
  exp: number;
}

export class CampusContextError extends Error {
  constructor(message = "Campus database context is required for this operation.") {
    super(message);
    this.name = "CampusContextError";
  }
}

function sessionSecret(): string {
  const value = process.env.BETTER_AUTH_SECRET;
  if (value) return value;
  if (process.env.NODE_ENV === "production") {
    throw new Error("BETTER_AUTH_SECRET must be set for campus routing");
  }
  return "development-only-secret-change-me";
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("base64url");
}

export function createActiveCampusToken(key: CampusKey, now: number = Date.now()): string {
  const issuedAt = Math.floor(now / 1000);
  const payload: ActiveCampusPayload = {
    v: 1,
    key,
    iat: issuedAt,
    exp: issuedAt + ACTIVE_CAMPUS_SECONDS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  return `${encoded}.${sign(encoded)}`;
}

export function verifyActiveCampusToken(
  token: string | null | undefined,
  now: number = Date.now(),
): CampusKey | null {
  if (!token) return null;
  const [encoded, signature] = token.split(".");
  if (!encoded || !signature) return null;
  const expected = sign(encoded);
  if (signature.length !== expected.length) return null;
  if (!timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) return null;

  try {
    const payload = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as ActiveCampusPayload;
    if (payload.v !== 1) return null;
    if (payload.key !== "GK" && payload.key !== "BOSSO") return null;
    if (!Number.isFinite(payload.exp) || payload.exp * 1000 <= now) return null;
    if (!Number.isFinite(payload.iat) || payload.iat * 1000 > now + 60_000) return null;
    return payload.key;
  } catch {
    return null;
  }
}

export async function setActiveCampus(key: CampusKey): Promise<void> {
  const jar = await cookies();
  jar.set(ACTIVE_CAMPUS_COOKIE, createActiveCampusToken(key), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ACTIVE_CAMPUS_SECONDS,
  });
}

export async function clearActiveCampus(): Promise<void> {
  const jar = await cookies();
  jar.set(ACTIVE_CAMPUS_COOKIE, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

/** Runs work with an explicit campus database context. */
export function runWithCampus<T>(key: CampusKey, work: () => T): T {
  return campusStore.run(key, work);
}

/**
 * Resolves the active campus from, in order:
 * 1. an explicit server-side scope (tests, actions, jobs);
 * 2. a middleware-established route campus;
 * 3. a signed active-campus cookie forwarded by middleware.
 *
 * There is deliberately no default campus and no fallback to the other DB.
 */
export async function getActiveCampusKey(): Promise<CampusKey> {
  const scoped = campusStore.getStore();
  if (scoped) return scoped;

  try {
    const headerStore = await headers();
    const routeCampus = normalizeCampusKey(headerStore.get(CAMPUS_ROUTE_HEADER));
    if (routeCampus) return routeCampus;

    const cookieCampus = verifyActiveCampusToken(headerStore.get(CAMPUS_TOKEN_HEADER));
    if (cookieCampus) return cookieCampus;
  } catch {
    // Vitest has no Next request store. Combined test databases use GK as the
    // default; production requests must still supply a campus explicitly.
    if (process.env.VITEST) {
      return normalizeCampusKey(process.env.TEST_DEFAULT_CAMPUS) ?? "GK";
    }
    throw new CampusContextError();
  }

  throw new CampusContextError();
}

export async function getActiveCampusKeyOrNull(): Promise<CampusKey | null> {
  try {
    return await getActiveCampusKey();
  } catch (error) {
    if (error instanceof CampusContextError) return null;
    throw error;
  }
}
