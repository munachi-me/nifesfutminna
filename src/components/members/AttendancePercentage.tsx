import type { AttendanceKpi as AttendanceKpiValue } from "@/modules/attendance/attendance-kpi.service";

export function AttendancePercentage({ kpi }: { kpi: AttendanceKpiValue }) {
  const value = kpi.percentage === null ? "N/A" : `${kpi.percentage}%`;

  return (
    <section
      className="app-panel min-w-0 p-3"
      aria-label={`Attendance: ${value}`}
      data-attendance-percentage
    >
      <p className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Attendance</p>
      <p className="mt-1 font-display text-xl font-extrabold tracking-[-0.04em] text-[var(--app-text)] tabular-nums">{value}</p>
    </section>
  );
}
