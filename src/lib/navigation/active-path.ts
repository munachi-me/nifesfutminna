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

/**
 * Campus workspaces keep their campus segment so the campus navigation item,
 * not Overview, owns the active state. Other nested routes keep their path and
 * are resolved by the longest matching navigation href.
 */
export function canonicalNavPath(pathname: string): string {
  return normalizePathname(pathname);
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
