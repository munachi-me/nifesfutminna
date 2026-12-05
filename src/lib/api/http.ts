import { NextResponse } from "next/server";
import type { Actor } from "@/lib/rbac/authorize";
import { can } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import type { ResourceScope } from "@/lib/rbac/authorize";

export function jsonError(status: number, message: string) {
  return NextResponse.json({ error: message }, { status });
}

/** Server-side guard for route handlers. 401 unauthenticated, 403 unauthorized. */
export function requirePermission(
  actor: Actor | null | undefined,
  permission: PermissionKey,
  scope: ResourceScope = {},
): NextResponse | null {
  if (!actor) return jsonError(401, "Authentication required");
  if (!can(actor, permission, scope)) return jsonError(403, "Not authorized for this action");
  return null;
}
