import Link from "next/link";
import { Icon, type IconName } from "@/components/dashboard/Icon";

export function KpiCard({
  label,
  value,
  detail,
  href,
  icon,
}: {
  label: string;
  value: string | number;
  detail?: string;
  href?: string;
  /** Retained for call-site compatibility; KPI cards share one treatment. */
  tone?: "brand" | "neutral" | "positive" | "warning" | "info";
  icon?: IconName;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-muted)]">{label}</p>
        {icon ? <Icon name={icon} className="h-4 w-4 shrink-0 text-[var(--app-brand-text)] opacity-70" /> : null}
      </div>
      <p className="mt-1.5 text-xl font-bold leading-none tracking-tight text-[var(--app-text)]">{value}</p>
      {detail ? <p className="mt-1 text-[10px] leading-3.5 text-[var(--app-text-muted)]">{detail}</p> : null}
    </>
  );

  const className = `block min-w-0 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-3 text-[var(--app-text)] transition ${href ? "hover:-translate-y-0.5 hover:border-[var(--app-border-strong)]" : ""}`;

  return href ? <Link href={href} className={className}>{body}</Link> : <div className={className}>{body}</div>;
}

export function KpiGrid({ children, columns = 4 }: { children: React.ReactNode; columns?: 4 | 5 }) {
  return (
    <div className={`grid grid-cols-2 gap-2.5 ${columns === 5 ? "lg:grid-cols-3 xl:grid-cols-5" : "lg:grid-cols-4"}`}>
      {children}
    </div>
  );
}
