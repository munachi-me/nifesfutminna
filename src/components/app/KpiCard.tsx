import Link from "next/link";
import { Icon, type IconName } from "@/components/dashboard/Icon";

const TONES = {
  brand: "border-[var(--app-brand-border)] bg-[var(--app-brand-soft)] text-[var(--app-brand-text)]",
  neutral: "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text)]",
  positive: "border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-200",
  warning: "border-amber-200 bg-amber-50 text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200",
  info: "border-sky-200 bg-sky-50 text-sky-900 dark:border-sky-500/30 dark:bg-sky-500/10 dark:text-sky-200",
} as const;

export function KpiCard({
  label,
  value,
  detail,
  href,
  tone = "neutral",
  icon,
}: {
  label: string;
  value: string | number;
  detail?: string;
  href?: string;
  tone?: keyof typeof TONES;
  icon?: IconName;
}) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] opacity-70">{label}</p>
        {icon ? <Icon name={icon} className="h-4 w-4 shrink-0 opacity-60" /> : null}
      </div>
      <p className="mt-2 text-2xl font-bold leading-none tracking-tight">{value}</p>
      {detail ? <p className="mt-1.5 text-[11px] leading-4 opacity-70">{detail}</p> : null}
    </>
  );

  const className = `block min-w-0 rounded-xl border p-3.5 transition ${TONES[tone]} ${href ? "hover:-translate-y-0.5 hover:shadow-sm" : ""}`;

  return href ? <Link href={href} className={className}>{body}</Link> : <div className={className}>{body}</div>;
}

export function KpiGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{children}</div>;
}
