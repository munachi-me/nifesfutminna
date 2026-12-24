import Link from "next/link";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { KpiCard, KpiGrid } from "@/components/app/KpiCard";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { attendanceErrorMessage, memberAttendanceWhere } from "@/modules/attendance/attendance.rules";
import { getAttendanceKpi, type AttendanceKpi as AttendanceKpiValue } from "@/modules/attendance/attendance-kpi.service";
import { checkInAction } from "../actions";
import { PendingButton } from "@/components/PendingButton";

function formatWhen(date: Date): string {
  return date.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

function startOfDay(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T00:00:00+01:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function endOfDay(value?: string): Date | undefined {
  if (!value) return undefined;
  const date = new Date(`${value}T23:59:59.999+01:00`);
  return Number.isNaN(date.getTime()) ? undefined : date;
}

function kpiCards(kpi: AttendanceKpiValue) {
  const missed = Math.max(0, kpi.eligible - kpi.attended);
  return (
    <KpiGrid>
      <KpiCard
        label="Attendance rate"
        value={kpi.percentage === null ? "N/A" : `${kpi.percentage}%`}
        detail={kpi.percentage === null ? "No eligible finalized sessions." : `${kpi.attended} of ${kpi.eligible} eligible`}
        icon="attendance"
      />
      <KpiCard label="Services attended" value={kpi.attended} detail="Present at finalized sessions." icon="check" />
      <KpiCard label="Services missed" value={missed} detail="Absent or unmarked eligible sessions." icon="close" />
      <KpiCard label="Approved excuses" value={kpi.exempted} detail="Excluded from the attendance rate." icon="shield" />
    </KpiGrid>
  );
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; checkedin?: string; error?: string; from?: string; to?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { token, checkedin, error, from, to } = await searchParams;
  const fromDate = startOfDay(from);
  const toDate = endOfDay(to);

  const attendance = await getAttendanceKpi(actor.id, { from: fromDate, to: toDate });
  const member = await prisma.user.findUnique({
    where: { id: actor.id },
    select: {
      campusId: true,
      unitMemberships: { where: { status: "ACTIVE" }, select: { unitId: true } },
      familyMemberships: { where: { status: "ACTIVE" }, select: { familyId: true } },
      dcgMemberships: { where: { status: "ACTIVE" }, select: { dcgGroupId: true } },
    },
  });
  const unitIds = member?.unitMemberships.map((membership) => membership.unitId) ?? [];
  const familyIds = member?.familyMemberships.map((membership) => membership.familyId) ?? [];
  const dcgIds = member?.dcgMemberships.map((membership) => membership.dcgGroupId) ?? [];
  const upcoming = await prisma.program.findMany({
    where: {
      status: { in: ["SCHEDULED", "ONGOING"] },
      startsAt: { gte: new Date() },
      OR: [
        { scope: "BOTH_CAMPUSES" },
        { scope: "CAMPUS", campusId: member?.campusId ?? "none" },
        { scope: "UNIT", unitId: { in: unitIds.length ? unitIds : ["none"] } },
        { scope: "FAMILY", familyId: { in: familyIds.length ? familyIds : ["none"] } },
        { scope: "DCG", dcgGroupId: { in: dcgIds.length ? dcgIds : ["none"] } },
      ],
    },
    select: { id: true, title: true, startsAt: true, venue: true, scope: true },
    orderBy: { startsAt: "asc" },
    take: 5,
  });
  const records = await prisma.attendanceRecord.findMany({
    where: {
      ...memberAttendanceWhere(actor.id),
      ...(fromDate || toDate
        ? { createdAt: { ...(fromDate ? { gte: fromDate } : {}), ...(toDate ? { lte: toDate } : {}) } }
        : {}),
    },
    include: { session: { include: { program: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const recent = records.slice(0, 5);
  const byProgram = new Map<string, { title: string; attended: number; total: number; last: Date }>();
  for (const record of records) {
    const key = record.session.program.id;
    const entry = byProgram.get(key) ?? { title: record.session.program.title, attended: 0, total: 0, last: record.createdAt };
    entry.total += 1;
    if (record.status === "PRESENT") entry.attended += 1;
    if (record.createdAt > entry.last) entry.last = record.createdAt;
    byProgram.set(key, entry);
  }
  const programBreakdown = [...byProgram.values()].sort((a, b) => b.last.getTime() - a.last.getTime()).slice(0, 5);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Attendance"
        title="Attendance"
        description="Attendance records are private to you and authorized administrators."
      />

      <div className="flex flex-wrap items-end justify-between gap-3">
        <form action="/attendance" className="flex flex-wrap items-end gap-2">
          <label className="field-label">
            From
            <input type="date" name="from" defaultValue={from ?? ""} className="field mt-1" />
          </label>
          <label className="field-label">
            To
            <input type="date" name="to" defaultValue={to ?? ""} className="field mt-1" />
          </label>
          <PendingButton label="Apply dates" pendingLabel="Filtering…" variant="secondary" />
          {from || to ? <a href="/attendance" className="btn-secondary px-3 py-2 text-xs">Clear</a> : null}
        </form>
        <p className="text-[10px] text-[var(--app-text-subtle)]">Rate is calculated from finalized sessions only.</p>
      </div>

      {kpiCards(attendance)}
      {checkedin === "1" ? <Notice tone="success">Check-in complete. Your attendance has been recorded.</Notice> : null}
      {error ? <Notice tone="error">{attendanceErrorMessage(error)}</Notice> : null}

      <section className="app-panel" aria-labelledby="checkin-heading">
        <div className="app-panel-header">
          <div>
            <h2 id="checkin-heading" className="app-panel-title">Check in with event code</h2>
            <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Scan the event QR code or enter the token shown by the event host.</p>
          </div>
        </div>
        <div className="app-panel-body">
          <form action={checkInAction} className="flex flex-wrap items-end gap-2">
            <label className="field-label min-w-0 flex-1 sm:max-w-sm">
              Event token
              <input name="token" defaultValue={token ?? ""} required className="field font-mono text-xs" />
            </label>
            <PendingButton label="Check in" pendingLabel="Checking in…" />
          </form>
          <p className="mt-2 text-[10px] leading-4 text-[var(--app-text-subtle)]">The token stays the same for the whole event.</p>
        </div>
      </section>

      <section className="app-panel" aria-labelledby="upcoming-heading">
        <div className="app-panel-header">
          <h2 id="upcoming-heading" className="app-panel-title">Upcoming sessions</h2>
          <Link href="/dashboard/programs" className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">View programs</Link>
        </div>
        {upcoming.length === 0 ? (
          <EmptyState title="No upcoming sessions" message="Scheduled programs in your scope will appear here." />
        ) : (
          <ul>
            {upcoming.map((program) => (
              <li key={program.id} className="app-list-row">
                <div className="min-w-0 flex-1">
                  <Link href={`/dashboard/programs/${program.id}`} className="truncate text-[13px] font-medium text-[var(--app-text)] hover:text-[var(--app-link)]">
                    {program.title}
                  </Link>
                  <p className="mt-0.5 text-[10px] text-[var(--app-text-subtle)]">
                    {formatWhen(program.startsAt)}{program.venue ? ` · ${program.venue}` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-[var(--app-surface-muted)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[var(--app-text-muted)]">
                  {program.scope === "BOTH_CAMPUSES" ? "Both campuses" : program.scope.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="app-panel" aria-labelledby="recent-heading">
        <div className="app-panel-header">
          <h2 id="recent-heading" className="app-panel-title">Recent activity</h2>
          <span className="text-[10px] text-[var(--app-text-subtle)]">Last {recent.length || 0}</span>
        </div>
        {recent.length === 0 ? (
          <EmptyState title="No recent attendance" message="Your check-ins will appear here." />
        ) : (
          <ul>
            {recent.map((record) => (
              <li key={record.id} className="app-list-row">
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-[var(--app-text)]">{record.session.program.title}</p>
                  <p className="mt-0.5 text-[10px] text-[var(--app-text-subtle)]">{formatWhen(record.createdAt)} WAT · {record.markedVia.toLowerCase()}</p>
                </div>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-emerald-700">{record.status.toLowerCase()}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {programBreakdown.length > 0 ? (
        <section className="app-panel" aria-labelledby="by-program-heading">
          <div className="app-panel-header">
            <h2 id="by-program-heading" className="app-panel-title">Attendance by programme</h2>
            <span className="text-[10px] text-[var(--app-text-subtle)]">Recent records</span>
          </div>
          <ul>
            {programBreakdown.map((item) => (
              <li key={item.title} className="app-list-row">
                <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-[var(--app-text)]">{item.title}</p>
                <span className="text-[11px] text-[var(--app-text-muted)]">{item.attended} of {item.total} recorded</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="app-panel" aria-labelledby="history-heading">
        <div className="app-panel-header">
          <h2 id="history-heading" className="app-panel-title">Full attendance history</h2>
          <span className="text-[10px] text-[var(--app-text-subtle)]">{records.length} records</span>
        </div>
        {records.length === 0 ? (
          <EmptyState title="No attendance records" message="Your check-ins will appear here." />
        ) : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[560px]">
              <thead>
                <tr>
                  <th>Programme</th>
                  <th>Date</th>
                  <th>Method</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.map((record) => (
                  <tr key={record.id}>
                    <td className="font-medium text-[var(--app-text)]">{record.session.program.title}</td>
                    <td className="text-[var(--app-text-secondary)]">{formatWhen(record.createdAt)}</td>
                    <td className="text-[var(--app-text-muted)]">{record.markedVia.toLowerCase()}</td>
                    <td className="whitespace-nowrap text-[10px] font-semibold uppercase tracking-wide text-emerald-700">{record.status.toLowerCase()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
