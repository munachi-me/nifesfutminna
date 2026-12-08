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
    if (compact) {
      return (
        <span
          className="inline-flex tabular-nums text-xs font-semibold text-[var(--app-text-muted)]"
          title="No eligible finalized sessions."
          aria-label="Attendance not available: no eligible finalized sessions"
        >
          N/A
        </span>
      );
    }
    return (
      <div className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-4 py-3">
        <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</p>
        <p className="mt-1 text-sm font-semibold text-[var(--app-text-muted)]">N/A</p>
        <p className="mt-0.5 text-[10px] text-[var(--app-text-subtle)]">No eligible finalized sessions.</p>
      </div>
    );
  }

  if (compact) {
    return (
      <span
        className="inline-flex tabular-nums text-sm font-bold text-[var(--app-text)]"
        title={`${kpi.attended} of ${kpi.eligible} eligible session${kpi.eligible === 1 ? "" : "s"} attended.`}
        aria-label={`${kpi.percentage}% attendance, ${kpi.attended} of ${kpi.eligible} eligible sessions`}
      >
        {kpi.percentage}%
      </span>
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
        <div className="relative h-16 w-16 shrink-0" role="img" aria-label={`${kpi.percentage} percent attendance`}>
          <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90" aria-hidden>
            <circle cx="32" cy="32" r="27" fill="none" stroke="var(--app-surface-strong)" strokeWidth="6" />
            <circle
              cx="32"
              cy="32"
              r="27"
              fill="none"
              stroke="var(--app-brand-solid)"
              strokeWidth="6"
              strokeLinecap="round"
              strokeDasharray={2 * Math.PI * 27}
              strokeDashoffset={2 * Math.PI * 27 * (1 - kpi.percentage / 100)}
            />
          </svg>
          <span className="absolute inset-0 grid place-items-center text-[10px] font-bold text-[var(--app-text)]">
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
