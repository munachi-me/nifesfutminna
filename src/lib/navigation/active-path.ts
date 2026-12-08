/**
 * Navigation matching is route-boundary based. A parent route such as /admin is
 * only active on its exact route; nested pages activate the most specific item.
 */
export function normalizePathname(pathname: string): string {
  const withoutQuery = pathname.split(/[?#]/, 1)[0] ?? "/";
  if (!withoutQuery || withoutQuery === "/") return "/";
  const trimmed = withoutQuery.replace(/\/+$/, "");
  return trimmed || "/";
}

export function matchesNavHref(pathname: string, href: string): boolean {
  const current = normalizePathname(pathname);
  const target = normalizePathname(href);
  if (target === "/") return current === "/";
  if (target === "/dashboard" || target === "/admin" || target === "/super-admin") {
    return current === target;
  }
  return current === target || current.startsWith(`${target}/`);
}

/** Maps a campus-scoped workspace URL back to its canonical section URL. */
export function canonicalNavPath(pathname: string): string {
  const normalized = normalizePathname(pathname);
  if (normalized === "/admin/campus" || normalized.startsWith("/admin/campus/")) {
    return normalized.replace(/^\/admin\/campus\/[^/]+/, "/admin");
  }
  if (normalized === "/super-admin/campuses" || normalized.startsWith("/super-admin/campuses/")) {
    return normalized.replace(/^\/super-admin\/campuses\/[^/]+/, "/super-admin");
  }
  return normalized;
}

/** Returns the longest matching href so exactly one navigation item is active. */
export function getActiveHref(pathname: string, hrefs: readonly string[]): string | null {
  let active: string | null = null;
  for (const href of hrefs) {
    if (!matchesNavHref(pathname, href)) continue;
    if (!active || normalizePathname(href).length > normalizePathname(active).length) {
      active = href;
    }
  }
  return active;
}
