import type { AttendanceKpi as AttendanceKpiValue } from "@/modules/attendance/attendance-kpi.service";

export function AttendancePercentage({ kpi }: { kpi: AttendanceKpiValue }) {
  const value = kpi.percentage === null ? "N/A" : `${kpi.percentage}%`;

  return (
    <section
      className="app-panel flex items-baseline gap-2 px-4 py-3"
      aria-label={`Attendance: ${value}`}
      data-attendance-percentage
    >
      <p className="font-display text-2xl font-extrabold tracking-[-0.04em] text-[var(--app-text)] tabular-nums">{value}</p>
      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Attendance</p>
    </section>
  );
}
