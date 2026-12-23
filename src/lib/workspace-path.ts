import { isSuperAdminGlobalPath } from "@/lib/super-admin/context-routes";

export type WorkspacePathActor = {
  isSuperAdmin: boolean;
  workspaceBase?: string;
  campusKey?: string | null;
};

const INTERNAL_ORIGIN = "https://nifes.internal";
const ADMIN_ROOT = "/admin";
const SUPER_ADMIN_ROOT = "/super-admin";

function splitPath(path: string): { pathname: string; search: string; hash: string } | null {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return null;
  try {
    const url = new URL(path, INTERNAL_ORIGIN);
    if (url.origin !== INTERNAL_ORIGIN) return null;
    if (!url.pathname.startsWith(`${ADMIN_ROOT}/`) && url.pathname !== ADMIN_ROOT &&
        !url.pathname.startsWith(`${SUPER_ADMIN_ROOT}/`) && url.pathname !== SUPER_ADMIN_ROOT) {
      return null;
    }
    return { pathname: url.pathname, search: url.search, hash: url.hash };
  } catch {
    return null;
  }
}

/** Returns a normalized internal workspace path, or null for anything else. */
export function safeWorkspacePath(path: string | null | undefined): string | null {
  if (!path) return null;
  const parts = splitPath(path.trim());
  return parts ? `${parts.pathname}${parts.search}${parts.hash}` : null;
}

function isUnderBase(pathname: string, base: string): boolean {
  return pathname === base || pathname.startsWith(`${base}/`);
}

function withCampusContext(actor: WorkspacePathActor, path: string): string {
  if (!actor.isSuperAdmin || !actor.campusKey) return path;
  if (path.startsWith("/super-admin/campuses/")) return path;
  if (/[?&]campus=/.test(path)) return path;
  if (isSuperAdminGlobalPath(path.split(/[?#]/)[0] ?? path)) return path;
  return `${path}${path.includes("?") ? "&" : "?"}campus=${actor.campusKey.toLowerCase()}`;
}

/**
 * Maps a shared action destination into the caller's workspace. Super Admin
 * actions must never fall through to an ordinary /admin route; ordinary admin
 * actions must never be redirected into /super-admin.
 */
export function workspacePath(actor: WorkspacePathActor, path: string): string {
  const fallbackBase = actor.isSuperAdmin
    ? SUPER_ADMIN_ROOT
    : actor.campusKey
      ? `${ADMIN_ROOT}/campuses/${actor.campusKey.toLowerCase()}`
      : ADMIN_ROOT;
  const base = safeWorkspacePath(actor.workspaceBase)?.split(/[?#]/)[0] ?? fallbackBase;
  const parts = splitPath(path);
  if (!parts) return withCampusContext(actor, base);

  let pathname = parts.pathname;

  if (actor.isSuperAdmin) {
    if (pathname === ADMIN_ROOT) pathname = SUPER_ADMIN_ROOT;
    else if (pathname.startsWith(`${ADMIN_ROOT}/`)) pathname = `${SUPER_ADMIN_ROOT}${pathname.slice(ADMIN_ROOT.length)}`;
    if (!pathname.startsWith(SUPER_ADMIN_ROOT)) return withCampusContext(actor, base);

    if (isUnderBase(pathname, base)) return withCampusContext(actor, `${pathname}${parts.search}${parts.hash}`);
    if (pathname === SUPER_ADMIN_ROOT) return withCampusContext(actor, `${base}${parts.search}${parts.hash}`);
    if (pathname.startsWith(`${SUPER_ADMIN_ROOT}/campuses/`)) {
      return withCampusContext(actor, `${pathname}${parts.search}${parts.hash}`);
    }

    if (base.startsWith(`${SUPER_ADMIN_ROOT}/campuses/`) && !isSuperAdminGlobalPath(pathname)) {
      return withCampusContext(actor, `${base}${pathname.slice(SUPER_ADMIN_ROOT.length)}${parts.search}${parts.hash}`);
    }
    return withCampusContext(actor, `${pathname}${parts.search}${parts.hash}`);
  }

  if (pathname.startsWith(SUPER_ADMIN_ROOT)) return withCampusContext(actor, base);
  if (pathname === ADMIN_ROOT) return withCampusContext(actor, `${base}${parts.search}${parts.hash}`);
  if (pathname.startsWith(`${ADMIN_ROOT}/campuses/`)) {
    return withCampusContext(actor, `${pathname}${parts.search}${parts.hash}`);
  }
  if (base.startsWith(`${ADMIN_ROOT}/campuses/`) && pathname.startsWith(`${ADMIN_ROOT}/`)) {
    return withCampusContext(actor, `${base}${pathname.slice(ADMIN_ROOT.length)}${parts.search}${parts.hash}`);
  }
  return withCampusContext(actor, `${pathname}${parts.search}${parts.hash}`);
}
