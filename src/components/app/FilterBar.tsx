"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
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
      <FilterSubmit label="Apply filters" />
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
  clearHref,
  children,
}: {
  label?: string;
  activeCount?: number;
  clearHref?: string;
  children: ReactNode;
}) {
  const detailsRef = useRef<HTMLDetailsElement>(null);
  const previousOverflowRef = useRef("");
  const [open, setOpen] = useState(false);

  const closePanel = () => {
    const details = detailsRef.current;
    if (!details) return;
    details.removeAttribute("open");
    document.body.style.overflow = previousOverflowRef.current;
    details.querySelector<HTMLElement>("summary")?.focus();
  };

  useEffect(() => {
    const details = detailsRef.current;
    if (!details) return;
    const sync = () => setOpen(details.open);
    details.addEventListener("toggle", sync);
    sync();
    return () => details.removeEventListener("toggle", sync);
  }, []);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      const details = detailsRef.current;
      if (details && !details.contains(event.target as Node)) details.removeAttribute("open");
    };
    document.addEventListener("pointerdown", onPointerDown);
    return () => document.removeEventListener("pointerdown", onPointerDown);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const mobile = window.matchMedia("(max-width: 640px)");
    const previousOverflow = document.body.style.overflow;
    previousOverflowRef.current = previousOverflow;
    const applyLock = () => {
      document.body.style.overflow = mobile.matches ? "hidden" : previousOverflow;
    };
    applyLock();
    mobile.addEventListener("change", applyLock);
    return () => {
      mobile.removeEventListener("change", applyLock);
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  return (
    <details
      ref={detailsRef}
      className="app-filter-popover"
      data-filter-popover
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          closePanel();
        }
      }}
    >
      <summary className="btn-secondary app-filter-trigger">
        {label}
        {activeCount > 0 ? <span className="app-filter-count">{activeCount}</span> : null}
      </summary>
      <div className="app-filter-panel" data-filter-panel>
        <div className="app-filter-panel-head">
          <p className="app-filter-panel-title">{label}</p>
          <button type="button" className="app-filter-panel-close" aria-label="Close filters" onClick={closePanel}>
            <span aria-hidden>×</span>
          </button>
        </div>
        <div className="app-filter-panel-body" data-filter-panel-body>{children}</div>
        <div className="app-filter-panel-actions" data-filter-panel-actions>
          {clearHref ? <a href={clearHref} className="app-filter-panel-clear">Clear filters</a> : null}
          <PendingButton label="Apply filters" pendingLabel="Applying…" className="app-filter-panel-apply" />
        </div>
      </div>
    </details>
  );
}

export function FilterSubmit({ label = "Apply" }: { label?: string }) {
  return <PendingButton label={label} pendingLabel="Applying…" variant="secondary" className="app-filter-trigger app-filter-submit" />;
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
