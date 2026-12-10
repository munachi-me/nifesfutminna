import { headers } from "next/headers";
import type { Actor } from "@/lib/rbac/authorize";
import { getOrdinaryAdminActor, type AdminActor } from "./admin-server";
import { getSuperAdminActor, type SuperAdminActor } from "./super-admin-server";
import { CAMPUS_CONTEXT_HEADER, normalizeCampusKey } from "@/lib/db/campus-constants";

export type WorkspaceActor = AdminActor | SuperAdminActor;

/**
 * Resolves the actor for the route that owns the request. Middleware marks
 * /admin as ordinary and /super-admin as super so a browser holding both
 * cookies cannot let one boundary answer for the other.
 */
export async function getWorkspaceActor(): Promise<WorkspaceActor | null> {
  const headerStore = await headers();
  const workspace = headerStore.get("x-nifes-workspace");
  const workspaceBase = headerStore.get("x-nifes-base-path") ?? undefined;
  const contextCampus = normalizeCampusKey(headerStore.get(CAMPUS_CONTEXT_HEADER));
  const actor = workspace === "super"
    ? await getSuperAdminActor()
    : workspace === "ordinary"
      ? await getOrdinaryAdminActor()
      : (await getOrdinaryAdminActor()) ?? (await getSuperAdminActor());
  return actor ? { ...actor, workspaceBase, ...(actor.isSuperAdmin ? { campusKey: contextCampus } : {}) } : null;
}

export function workspaceActor(value: Actor | null | undefined): WorkspaceActor | null {
  if (!value) return null;
  return value.isSuperAdmin
    ? (value as SuperAdminActor)
    : (value as AdminActor);
}
