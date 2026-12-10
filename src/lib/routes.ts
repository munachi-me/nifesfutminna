/**
 * Canonical URL builders. Keep campus paths in one place so public, admin and
 * Super Admin links cannot drift back to singular/plural or casing variants.
 */
export const PUBLIC_CAMPUSES_PATH = "/campuses";
export const ADMIN_CAMPUSES_PATH = "/admin/campuses";
export const SUPER_ADMIN_CAMPUSES_PATH = "/super-admin/campuses";

export function campusUrlKey(value: string): string {
  return value.trim().toLowerCase();
}

/** Reads the campus segment from an active admin or Super Admin workspace. */
export function campusKeyFromWorkspaceBase(base?: string | null): "gk" | "bosso" | null {
  const match = /^\/(?:admin|super-admin)\/campuses\/([^/]+)/.exec(base ?? "");
  const key = match?.[1]?.toLowerCase();
  return key === "gk" || key === "bosso" ? key : null;
}

function withSection(base: string, section?: string): string {
  if (!section) return base;
  return `${base}/${section.replace(/^\/+/, "")}`;
}

export function publicCampusPath(campusKey: string, section?: string): string {
  return withSection(`${PUBLIC_CAMPUSES_PATH}/${campusUrlKey(campusKey)}`, section);
}

export function adminCampusPath(campusKey: string, section?: string): string {
  return withSection(`${ADMIN_CAMPUSES_PATH}/${campusUrlKey(campusKey)}`, section);
}

export function superAdminCampusPath(campusKey: string, section?: string): string {
  return withSection(`${SUPER_ADMIN_CAMPUSES_PATH}/${campusUrlKey(campusKey)}`, section);
}

type WorkspaceActorLike = {
  isSuperAdmin?: boolean;
  workspaceBase?: string;
};

export function adminWorkspaceBase(actor: WorkspaceActorLike): string {
  return actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
}

/** Keeps a campus section link inside the current workspace when one is active. */
export function adminCampusSectionPath(actor: WorkspaceActorLike, campusKey: string, section?: string): string {
  const base = actor.workspaceBase;
  if (base?.startsWith(`${ADMIN_CAMPUSES_PATH}/`) || base?.startsWith(`${SUPER_ADMIN_CAMPUSES_PATH}/`)) {
    return withSection(base, section);
  }
  return actor.isSuperAdmin ? superAdminCampusPath(campusKey, section) : adminCampusPath(campusKey, section);
}
