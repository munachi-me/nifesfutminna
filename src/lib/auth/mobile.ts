import { auth } from "./auth";
import { actorForUserId } from "./actor";
import { getMemberPortalAccess } from "./server";
import type { Actor } from "@/lib/rbac/authorize";

const APP_URL = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export function bearerToken(request: Request): string | null {
  const header = request.headers.get("authorization");
  if (!header?.toLowerCase().startsWith("bearer ")) return null;
  const token = header.slice(7).trim();
  return token || null;
}

interface MobileSessionPayload {
  session?: { user?: { id?: string } };
  user?: { id?: string };
}

/**
 * Native clients authenticate with Better Auth's bearer plugin. Resolving the
 * session through the auth handler keeps the bearer hook, session expiry and
 * revocation behaviour identical to the web cookie path.
 */
export async function mobileSessionUserId(request: Request): Promise<string | null> {
  const token = bearerToken(request);
  if (!token) return null;
  const response = await auth.handler(
    new Request(new URL("/api/auth/get-session", APP_URL), {
      method: "GET",
      headers: { authorization: `Bearer ${token}` },
    }),
  );
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as MobileSessionPayload | null;
  return payload?.session?.user?.id ?? payload?.user?.id ?? null;
}

export async function getMobileActor(request: Request): Promise<Actor | null> {
  const userId = await mobileSessionUserId(request);
  return userId ? actorForUserId(userId) : null;
}

export interface MobileActorAccess {
  actor: Actor;
  access: NonNullable<Awaited<ReturnType<typeof getMemberPortalAccess>>>;
  ready: boolean;
}

/** Member APIs require a verified, completed profile except for /me and onboarding. */
export async function getMobileActorAccess(request: Request): Promise<MobileActorAccess | null> {
  const actor = await getMobileActor(request);
  if (!actor) return null;
  const access = await getMemberPortalAccess(actor.id);
  if (!access) return null;
  return {
    actor,
    access,
    ready: Boolean(access.emailVerified && access.onboardingCompletedAt && access.photoFileId),
  };
}
