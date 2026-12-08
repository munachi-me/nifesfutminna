import type { AttendanceKpi as AttendanceKpiValue } from "@/modules/attendance/attendance-kpi.service";

export function AttendanceKpi({
  kpi,
  label = "Attendance rate",
  compact = false,
}: {
  kpi: AttendanceKpiValue;
  label?: string;
  compact?: boolean;
}) {
  if (kpi.percentage === null) {
    return (
      <div className={compact ? "text-right" : "rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3"}>
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</p>
        <p className={`${compact ? "text-xs" : "mt-1 text-sm"} font-semibold text-[var(--app-text-muted)]`}>No attendance yet</p>
        <p className="mt-0.5 text-[10px] text-[var(--app-text-subtle)]">No eligible finalized sessions.</p>
      </div>
    );
  }

  if (compact) {
    return (
      <div className="text-right">
        <p className="text-sm font-bold tabular-nums text-[var(--app-text)]">{kpi.percentage}%</p>
        <p className="text-[10px] text-[var(--app-text-subtle)]">{kpi.attended}/{kpi.eligible} sessions</p>
      </div>
    );
  }

  return (
    <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</p>
          <p className="mt-1 font-display text-3xl font-extrabold tracking-[-0.04em] text-[var(--app-text)]">{kpi.percentage}%</p>
          <p className="mt-1 text-xs text-[var(--app-text-muted)]">
            {kpi.attended} attended / {kpi.eligible} eligible session{kpi.eligible === 1 ? "" : "s"}
          </p>
        </div>
        <div
          className="grid h-16 w-16 shrink-0 place-items-center rounded-full"
          style={{ background: `conic-gradient(var(--app-brand-solid) ${kpi.percentage * 3.6}deg, var(--app-surface-strong) 0deg)` }}
          role="img"
          aria-label={`${kpi.percentage} percent attendance`}
        >
          <span className="grid h-12 w-12 place-items-center rounded-full bg-[var(--app-surface-muted)] text-[10px] font-bold text-[var(--app-text)]">
            {kpi.percentage}%
          </span>
        </div>
      </div>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-[var(--app-surface-strong)]">
        <div className="h-full rounded-full bg-[var(--app-brand-solid)]" style={{ width: `${kpi.percentage}%` }} />
      </div>
      {kpi.exempted > 0 ? (
        <p className="mt-2 text-[10px] text-[var(--app-text-subtle)]">{kpi.exempted} approved excuse{kpi.exempted === 1 ? "" : "s"} excluded.</p>
      ) : null}
    </div>
  );
}
