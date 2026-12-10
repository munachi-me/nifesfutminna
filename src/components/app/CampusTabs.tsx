import Link from "next/link";
import type { CampusOption } from "@/lib/rbac/campus-context";
import { compareCampuses } from "@/lib/campuses";
import { filterHref, type FilterParams } from "@/lib/filters";

export function CampusTabs({
  campuses,
  selectedKey,
  basePath,
  params = {},
  canSwitch,
  includeAll = false,
  allLabel = "All Campuses",
}: {
  campuses: CampusOption[];
  selectedKey?: string | null;
  basePath: string;
  params?: FilterParams;
  canSwitch: boolean;
  includeAll?: boolean;
  allLabel?: string;
}) {
  if (basePath.startsWith("/super-admin")) return null;

  const ordered = [...campuses].sort(compareCampuses);
  const matched = ordered.find((campus) => campus.key.toLowerCase() === selectedKey?.toLowerCase());
  const selected = matched ?? (includeAll ? null : ordered[0]);
  const campusRoute = /^\/(super-admin\/campuses|admin\/campuses)\/[^/]+(\/.*)?$/.exec(basePath);
  const workspaceRoot = basePath.startsWith("/admin") ? "/admin" : basePath.startsWith("/super-admin") ? "/super-admin" : null;
  const campusRoot = workspaceRoot === "/admin" ? "/admin/campuses" : workspaceRoot === "/super-admin" ? "/super-admin/campuses" : "";
  const campusSuffix = campusRoute?.[2] ?? (workspaceRoot ? basePath.slice(workspaceRoot.length) : "");
  const allHref = workspaceRoot
    ? filterHref(`${workspaceRoot}${campusSuffix}`, params, { campus: undefined })
    : filterHref(basePath, params, { campus: undefined });
  const campusHref = (key: string) => workspaceRoot
    ? filterHref(`${campusRoot}/${key.toLowerCase()}${campusSuffix}`, params, { campus: undefined })
    : filterHref(basePath, params, { campus: key });

  if (ordered.length === 0) return null;

  if (!canSwitch) {
    return (
      <div className="app-campus-context" aria-label="Current campus context">
        <span className="app-campus-context-label">Campus</span>
        <span className="app-campus-context-value">{selected?.name ?? "No campus"}</span>
      </div>
    );
  }

  return (
    <div className="app-campus-tabs" role="tablist" aria-label="Campus context">
      {includeAll ? (
        <Link
          href={allHref}
          role="tab"
          aria-selected={!selected}
          className={`app-campus-tab ${!selected ? "app-campus-tab--active" : ""}`}
        >
          {allLabel}
        </Link>
      ) : null}
      {ordered.map((campus) => {
        const active = campus.key === selected?.key;
        const label = campus.key.toUpperCase() === "GK" ? "GK" : "Bosso";
        const href = campusHref(campus.key.toLowerCase());
        const className = `app-campus-tab ${active ? "app-campus-tab--active" : ""}`;
        // Campus workspaces use a full navigation so the campus segment is
        // applied by middleware before the route renders.
        return campusRoute ? (
          <a key={campus.id} href={href} role="tab" aria-selected={active} className={className}>
            {label}
          </a>
        ) : (
          <Link key={campus.id} href={href} role="tab" aria-selected={active} className={className}>
            {label}
          </Link>
        );
      })}
    </div>
  );
}
