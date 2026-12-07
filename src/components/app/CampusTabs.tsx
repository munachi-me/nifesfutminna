import Link from "next/link";
import type { CampusOption } from "@/lib/rbac/campus-context";
import { filterHref, type FilterParams } from "@/lib/filters";

export function CampusTabs({
  campuses,
  selectedKey,
  basePath,
  params = {},
  canSwitch,
  includeAll = false,
  allLabel = "All campuses",
}: {
  campuses: CampusOption[];
  selectedKey?: string | null;
  basePath: string;
  params?: FilterParams;
  canSwitch: boolean;
  includeAll?: boolean;
  allLabel?: string;
}) {
  const matched = campuses.find((campus) => campus.key.toLowerCase() === selectedKey?.toLowerCase());
  const selected = matched ?? (includeAll ? null : campuses[0]);

  if (campuses.length === 0) return null;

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
          href={filterHref(basePath, params, { campus: undefined })}
          role="tab"
          aria-selected={!selected}
          className={`app-campus-tab ${!selected ? "app-campus-tab--active" : ""}`}
        >
          {allLabel}
        </Link>
      ) : null}
      {campuses.map((campus) => {
        const active = campus.key === selected?.key;
        return (
          <Link
            key={campus.id}
            href={filterHref(basePath, params, { campus: campus.key.toLowerCase() })}
            role="tab"
            aria-selected={active}
            className={`app-campus-tab ${active ? "app-campus-tab--active" : ""}`}
          >
            {campus.key} Campus
          </Link>
        );
      })}
    </div>
  );
}
