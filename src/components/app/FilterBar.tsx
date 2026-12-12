"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { PendingButton } from "@/components/PendingButton";

export function FilterBar({ action, children }: { action: string; children: ReactNode }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const routeCampus = /^\/(?:super-admin|admin)\/campuses\/(gk|bosso)/.exec(pathname)?.[1];
  const campus = routeCampus ?? searchParams.get("campus");
  return (
    <form action={action} className="app-filter-bar">
      {campus === "gk" || campus === "bosso" ? <input type="hidden" name="campus" value={campus} /> : null}
      {children}
    </form>
  );
}

export function FilterSearch({
  name = "q",
  defaultValue,
  placeholder = "Search",
  label = "Search",
}: {
  name?: string;
  defaultValue?: string;
  placeholder?: string;
  label?: string;
}) {
  return (
    <label className="app-filter-search">
      <span className="sr-only">{label}</span>
      <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-subtle)]" />
      <input name={name} defaultValue={defaultValue ?? ""} placeholder={placeholder} className="field app-filter-control pl-8" />
    </label>
  );
}

export function FilterSelect({
  name,
  label,
  defaultValue,
  children,
  className = "",
}: {
  name: string;
  label: string;
  defaultValue?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`app-filter-select ${className}`}>
      <span className="sr-only">{label}</span>
      <select name={name} defaultValue={defaultValue ?? ""} className="field app-filter-control">
        {children}
      </select>
    </label>
  );
}

export function FilterPopover({
  label = "Filter",
  activeCount = 0,
  children,
}: {
  label?: string;
  activeCount?: number;
  children: ReactNode;
}) {
  return (
    <details className="app-filter-popover">
      <summary className="btn-secondary app-filter-trigger">
        {label}
        {activeCount > 0 ? <span className="app-filter-count">{activeCount}</span> : null}
      </summary>
      <div className="app-filter-panel">
        {children}
        <PendingButton label="Apply filters" pendingLabel="Applying…" className="mt-1 w-full px-3 py-2 text-xs" />
      </div>
    </details>
  );
}

export function FilterSubmit({ label = "Apply" }: { label?: string }) {
  return <PendingButton label={label} pendingLabel="Applying…" variant="secondary" className="app-filter-trigger" />;
}

export function FilterChips({
  items,
  clearHref,
}: {
  items: Array<{ key: string; label: string; href: string }>;
  clearHref?: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className="app-filter-chips" aria-label="Active filters">
      {items.map((item) => (
        <Link key={item.key} href={item.href} className="app-filter-chip">
          <span>{item.label}</span>
          <span aria-hidden>×</span>
          <span className="sr-only">Remove filter</span>
        </Link>
      ))}
      {clearHref ? <Link href={clearHref} className="app-filter-clear">Clear all</Link> : null}
    </div>
  );
}

export function FilterResultCount({ count, noun = "records" }: { count: number; noun?: string }) {
  const singular = /(?:ch|sh|ss|x|z)es$/.test(noun)
    ? noun.slice(0, -2)
    : noun.replace(/s$/, "");
  return <span className="app-filter-result">{count} {count === 1 ? singular : noun}</span>;
}
