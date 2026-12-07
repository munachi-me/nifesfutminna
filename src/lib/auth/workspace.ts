import { headers } from "next/headers";
import type { Actor } from "@/lib/rbac/authorize";
import { getOrdinaryAdminActor, type AdminActor } from "./admin-server";
import { getSuperAdminActor, type SuperAdminActor } from "./super-admin-server";

export type WorkspaceActor = AdminActor | SuperAdminActor;

/**
 * Resolves the actor for the route that owns the request. Middleware marks
 * /admin as ordinary and /super-admin as super so a browser holding both
 * cookies cannot let one boundary answer for the other.
 */
export async function getWorkspaceActor(): Promise<WorkspaceActor | null> {
  const workspace = (await headers()).get("x-nifes-workspace");
  if (workspace === "super") return getSuperAdminActor();
  if (workspace === "ordinary") return getOrdinaryAdminActor();
  const ordinary = await getOrdinaryAdminActor();
  if (ordinary) return ordinary;
  return getSuperAdminActor();
}

export function workspaceActor(value: Actor | null | undefined): WorkspaceActor | null {
  if (!value) return null;
  return value.isSuperAdmin
    ? (value as SuperAdminActor)
    : (value as AdminActor);
}
