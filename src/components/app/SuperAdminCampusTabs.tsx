"use client";

import Link from "next/link";
import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { isSuperAdminGlobalPath } from "@/lib/super-admin/context-routes";

const CAMPUS_ROUTE = /^\/super-admin\/campuses\/(gk|bosso)(\/.*)?$/;
const ROUTE_SECTIONS = new Set([
  "",
  "/announcements",
  "/applications",
  "/attendance",
  "/audit",
  "/dcg",
  "/families",
  "/forum-promotion",
  "/leadership",
  "/members",
  "/prayer-requests",
  "/programs",
  "/reports",
  "/services",
  "/settings",
  "/system/roles",
  "/training",
  "/units",
]);

function normalize(value: string | null | undefined): "gk" | "bosso" | null {
  return value === "gk" || value === "bosso" ? value : null;
}

function hrefWithQuery(path: string, query: URLSearchParams, campus?: "gk" | "bosso") {
  const next = new URLSearchParams(query);
  next.delete("campus");
  if (campus) next.set("campus", campus);
  const search = next.toString();
  return search ? `${path}?${search}` : path;
}

export function SuperAdminCampusTabs() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const isGlobal = isSuperAdminGlobalPath(pathname);
  const routeMatch = CAMPUS_ROUTE.exec(pathname);
  const routeKey = normalize(routeMatch?.[1]);
  const queryKey = normalize(searchParams.get("campus"));
  const selected = routeKey ?? queryKey;
  const section = routeMatch ? (routeMatch[2] ?? "") : pathname.slice("/super-admin".length);
  const allPath = `/super-admin${section || ""}`;
  const query = new URLSearchParams(searchParams.toString());
  query.delete("campus");

  const campusHref = (key: "gk" | "bosso") => {
    if (ROUTE_SECTIONS.has(section)) {
      return hrefWithQuery(`/super-admin/campuses/${key}${section}`, query);
    }
    return hrefWithQuery(allPath, query, key);
  };

  useEffect(() => {
    if (isGlobal || !selected) return;
    const onClick = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      if (!(event.target instanceof Element)) return;
      const anchor = event.target.closest("a[href]");
      if (!(anchor instanceof HTMLAnchorElement)) return;
      if (anchor.dataset.campusContextLink !== undefined) return;
      if ((anchor.target && anchor.target !== "_self") || anchor.hasAttribute("download")) return;
      const target = new URL(anchor.href, window.location.href);
      if (target.origin !== window.location.origin || !target.pathname.startsWith("/super-admin")) return;
      if (target.pathname.startsWith("/super-admin/login")) return;
      if (CAMPUS_ROUTE.test(target.pathname) || target.searchParams.has("campus")) return;

      const targetSection = target.pathname.slice("/super-admin".length);
      const next = ROUTE_SECTIONS.has(targetSection)
        ? new URL(`/super-admin/campuses/${selected}${targetSection}`, target.origin)
        : new URL(target.pathname, target.origin);
      if (!ROUTE_SECTIONS.has(targetSection)) next.searchParams.set("campus", selected);
      target.searchParams.forEach((value, key) => {
        if (key !== "campus") next.searchParams.set(key, value);
      });
      event.preventDefault();
      window.location.assign(next.href);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [isGlobal, selected]);

  if (isGlobal) return null;

  return (
    <div className="app-campus-tabs mb-3" role="tablist" aria-label="Super Administrator campus context" data-super-admin-campus-tabs>
      <Link
        href={hrefWithQuery(allPath, query)}
        role="tab"
        aria-selected={!selected}
        data-campus-context-link
        className={`app-campus-tab ${!selected ? "app-campus-tab--active" : ""}`}
      >
        All Campuses
      </Link>
      {(["gk", "bosso"] as const).map((key) => (
        <Link
          key={key}
          href={campusHref(key)}
          role="tab"
          aria-selected={selected === key}
          data-campus-context-link
          className={`app-campus-tab ${selected === key ? "app-campus-tab--active" : ""}`}
        >
          {key === "gk" ? "GK" : "Bosso"}
        </Link>
      ))}
    </div>
  );
}
