"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { isSuperAdminGlobalPath } from "@/lib/super-admin/context-routes";

const CAMPUS_PREFIXES = ["/super-admin/campuses/", "/admin/campuses/"];

/** Canonical campus links need a document navigation because middleware scopes them. */
export function CampusWorkspaceLinks() {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      const target = new URL(anchor.href, window.location.href);
      if (target.origin !== window.location.origin || !CAMPUS_PREFIXES.some((prefix) => target.pathname.startsWith(prefix))) return;
      event.preventDefault();
      window.location.assign(target.href);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  return null;
}

/** Server actions land on a real section route; restore the campus segment. */
export function CampusWorkspaceUrl() {
  const pathname = usePathname();

  useEffect(() => {
    const url = new URL(window.location.href);
    if (isSuperAdminGlobalPath(url.pathname)) {
      if (!url.searchParams.has("campus")) return;
      url.searchParams.delete("campus");
      window.history.replaceState(null, "", url);
      return;
    }
    const campus = url.searchParams.get("campus");
    if ((campus !== "gk" && campus !== "bosso") || CAMPUS_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;
    const root = url.pathname === "/admin" || url.pathname.startsWith("/admin/")
      ? "/admin"
      : url.pathname === "/super-admin" || url.pathname.startsWith("/super-admin/")
        ? "/super-admin"
        : null;
    if (!root) return;
    const prefix = root === "/admin" ? "/admin/campuses/" : "/super-admin/campuses/";
    url.pathname = `${prefix}${campus}${url.pathname.slice(root.length)}`;
    url.searchParams.delete("campus");
    window.history.replaceState(null, "", url);
  }, [pathname]);

  return null;
}
