import { headers } from "next/headers";
import { auth } from "./auth";
import { prisma } from "@/lib/db/client";
import { actorForUserId } from "./actor";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { getActiveCampusKeyOrNull } from "@/lib/db/campus-context";
import type { Actor } from "@/lib/rbac/authorize";

async function sessionWithCampus() {
  // Read request headers first so Next.js marks the route dynamic before
  // Better Auth is constructed during build-time prerendering.
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });
  if (!session?.user?.id) return null;
  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { campus: { select: { key: true } } },
  });
  const campusKey =
    normalizeCampusKey(user?.campus?.key) ?? (await getActiveCampusKeyOrNull());
  return { session, campusKey };
}

export async function getActiveAuthSession() {
  return sessionWithCampus();
}

/** One canonical session now serves both campuses. */
export async function getAnyAuthSession() {
  return sessionWithCampus();
}

/**
 * Resolves the server-side Actor for the current request through Better Auth.
 * The member's home campus is organisational attribution, not a database
 * selector.
 */
export async function getCurrentActor(): Promise<Actor | null> {
  const active = await sessionWithCampus();
  if (!active) return null;
  return actorForUserId(active.session.user.id, active.campusKey);
}

export async function requireActor(): Promise<Actor> {
  const actor = await getCurrentActor();
  if (!actor) throw new Error("UNAUTHENTICATED");
  return actor;
}

/** Server-side gate for member-only endpoints and server actions. */
export async function getMemberPortalAccess(userId: string) {
  return prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      emailVerified: true,
      onboardingCompletedAt: true,
      photoFileId: true,
    },
  });
}
