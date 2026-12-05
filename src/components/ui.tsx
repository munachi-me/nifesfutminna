import type { ReactNode } from "react";

export function Card({
  title,
  description,
  children,
  className = "",
  action,
  id,
}: {
  title?: string;
  description?: string;
  children: ReactNode;
  className?: string;
  action?: ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className={`surface-card rounded-2xl p-5 sm:p-6 ${className}`}>
      {title || action ? (
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            {title ? <h2 className="text-[15px] font-semibold tracking-tight text-[var(--app-text)]">{title}</h2> : null}
            {description ? <p className="mt-1 max-w-2xl text-sm leading-6 text-[var(--app-text-muted)]">{description}</p> : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow ? (
          <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[var(--app-accent-text)]">{eyebrow}</p>
        ) : null}
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-[28px]">{title}</h1>
        {description ? (
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--app-text-muted)]">{description}</p>
        ) : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function Stat({ label, value, hint }: { label: string; value: ReactNode; hint?: string }) {
  return (
    <div className="surface-card relative overflow-hidden rounded-2xl px-4 py-4">
      <span className="absolute inset-x-0 top-0 h-0.5 bg-[var(--app-brand-solid)]/70" aria-hidden />
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</p>
      <p className="mt-1.5 text-2xl font-bold tracking-tight text-[var(--app-text)]">{value}</p>
      {hint ? <p className="mt-1 text-xs leading-5 text-[var(--app-text-muted)]">{hint}</p> : null}
    </div>
  );
}

const STATUS_STYLES: Record<string, string> = {
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  APPROVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PUBLISHED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  RESOLVED: "bg-emerald-50 text-emerald-700 ring-emerald-200",
  PENDING: "bg-amber-50 text-amber-700 ring-amber-200",
  SUBMITTED: "bg-amber-50 text-amber-700 ring-amber-200",
  UNDER_REVIEW: "bg-amber-50 text-amber-700 ring-amber-200",
  DRAFT: "bg-slate-100 text-slate-600 ring-slate-200",
  WITHDRAWN: "bg-slate-100 text-slate-600 ring-slate-200",
  ARCHIVED: "bg-slate-100 text-slate-600 ring-slate-200",
  CLOSED: "bg-slate-100 text-slate-600 ring-slate-200",
  EXPIRED: "bg-slate-100 text-slate-600 ring-slate-200",
  CANCELLED: "bg-red-50 text-red-700 ring-red-200",
  REJECTED: "bg-red-50 text-red-700 ring-red-200",
  SUSPENDED: "bg-red-50 text-red-700 ring-red-200",
  DEACTIVATED: "bg-slate-100 text-slate-500 ring-slate-200",
  GRADUATED: "bg-slate-100 text-slate-700 ring-slate-200",
  SCHEDULED: "bg-sky-50 text-sky-700 ring-sky-200",
  ONGOING: "bg-sky-50 text-sky-700 ring-sky-200",
  OPEN: "bg-emerald-50 text-emerald-700 ring-emerald-200",
};

export function StatusBadge({ status }: { status: string }) {
  const normalized = status.toUpperCase();
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold capitalize ring-1 ring-inset ${
        STATUS_STYLES[normalized] ?? "bg-slate-100 text-slate-700 ring-slate-200"
      }`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />
      {normalized.replaceAll("_", " ").toLowerCase()}
    </span>
  );
}

export function EmptyState({
  message,
  title,
  action,
}: {
  message: string;
  title?: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-xl border border-dashed border-[var(--app-border-strong)] bg-[var(--app-surface-muted)] px-4 py-6 text-sm text-[var(--app-text-muted)]">
      {title ? <p className="font-semibold text-[var(--app-text-secondary)]">{title}</p> : null}
      <p className={title ? "mt-1 leading-6" : "leading-6"}>{message}</p>
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export function Notice({
  tone = "info",
  children,
}: {
  tone?: "success" | "error" | "info";
  children: ReactNode;
}) {
  const styles = {
    success: "border-emerald-200 bg-emerald-50 text-emerald-800",
    error: "border-red-200 bg-red-50 text-red-700",
    info: "border-slate-200 bg-slate-50 text-slate-700",
  } as const;
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm leading-6 ${styles[tone]}`}>
      {children}
    </p>
  );
}
