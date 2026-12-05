import { cookies } from "next/headers";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike } from "@/lib/rbac/permissions";
import { DEFAULT_ROLE_PERMISSIONS, type RoleKey } from "@/lib/rbac/permissions";

/**
 * Builds the server-side Actor (identity + scoped role grants) for the
 * current request from the Better Auth session cookie. Every protected
 * server path resolves authorization through this module.
 */
export async function getCurrentActor(): Promise<Actor | null> {
  const store = await cookies();
  const token = store.get("better-auth.session_token")?.value;
  if (!token) return null;

  const { createHash } = await import("node:crypto");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  const session = await prisma.authSession.findUnique({
    where: { tokenHash },
    include: {
      user: {
        include: {
          roleAssignments: { include: { role: { include: { rolePerms: { include: { permission: true } } } } } },
        },
      },
    },
  });
  if (!session || !session.active || session.expiresAt < new Date()) return null;

  const user = session.user;
  const assignments: RoleAssignmentLike[] = user.roleAssignments.map((ra) => ({
    roleId: ra.roleId,
    roleKey: ra.role.key as RoleKey,
    scopeType: ra.scopeType as RoleAssignmentLike["scopeType"],
    campusId: ra.campusId,
    unitId: ra.unitId,
    familyId: ra.familyId,
    dcgGroupId: ra.dcgGroupId,
    permissions: ra.role.rolePerms.map((rp) => rp.permission.key as PermissionKey),
  }));

  return { id: user.id, status: user.status, assignments };
}

export { DEFAULT_ROLE_PERMISSIONS };
