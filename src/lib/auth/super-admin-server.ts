import { redirect } from "next/navigation";
import type { Actor } from "@/lib/rbac/authorize";
import { PERMISSIONS, type PermissionKey } from "@/lib/rbac/permissions";
import { getSuperAdminSession } from "./super-admin";

export interface SuperAdminActor extends Actor {
  isSuperAdmin: true;
  adminAssignmentId: null;
  roleLabel: string;
}

/** Builds the environment-backed actor only after a valid Super Admin session. */
export function superAdminActor(): SuperAdminActor {
  return {
    id: "super_admin",
    status: "ACTIVE",
    gender: null,
    campusId: null,
    campusKey: null,
    isSuperAdmin: true,
    adminAssignmentId: null,
    roleLabel: "Super Administrator",
    assignments: [
      {
        roleId: "env-super-admin",
        roleKey: "SUPER_ADMIN",
        scopeType: "SYSTEM",
        campusId: null,
        unitId: null,
        familyId: null,
        dcgGroupId: null,
        genderScope: null,
        effectiveFrom: new Date(0),
        effectiveUntil: null,
        permissions: [...PERMISSIONS] as PermissionKey[],
      },
    ],
    tags: [],
  };
}

export async function getSuperAdminActor(now: number = Date.now()): Promise<SuperAdminActor | null> {
  const session = await getSuperAdminSession(now);
  return session ? superAdminActor() : null;
}

export async function requireSuperAdmin(): Promise<SuperAdminActor> {
  const actor = await getSuperAdminActor();
  if (!actor) redirect("/super-admin/login");
  return actor;
}
