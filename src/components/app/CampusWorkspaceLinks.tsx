"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const CAMPUS_PREFIX = "/super-admin/campuses/";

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
      if (target.origin !== window.location.origin || !target.pathname.startsWith(CAMPUS_PREFIX)) return;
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
    const campus = url.searchParams.get("campus");
    if ((campus !== "gk" && campus !== "bosso") || url.pathname.startsWith(CAMPUS_PREFIX)) return;
    if (!url.pathname.startsWith("/super-admin/")) return;
    url.pathname = `${CAMPUS_PREFIX}${campus}${url.pathname.slice("/super-admin".length)}`;
    url.searchParams.delete("campus");
    window.history.replaceState(null, "", url);
  }, [pathname]);

  return null;
}
