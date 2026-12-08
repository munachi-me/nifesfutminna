import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { attendanceErrorMessage, memberAttendanceWhere } from "@/modules/attendance/attendance.rules";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { AttendanceKpi } from "@/components/members/AttendanceKpi";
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

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; checkedin?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { token, checkedin, error } = await searchParams;

  const attendance = await getAttendanceKpi(actor.id);
  const records = await prisma.attendanceRecord.findMany({
    where: memberAttendanceWhere(actor.id),
    include: { session: { include: { program: true } } },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Attendance"
        title="Attendance"
        description="Attendance records are private to you and authorized administrators."
      />
      <AttendanceKpi kpi={attendance} label="Attendance rate" />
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

      <section className="app-panel" aria-labelledby="history-heading">
        <div className="app-panel-header">
          <h2 id="history-heading" className="app-panel-title">Your history</h2>
          <span className="text-[10px] text-[var(--app-text-subtle)]">{records.length} records</span>
        </div>
        {records.length === 0 ? (
          <EmptyState title="No attendance records" message="Your check-ins will appear here." />
        ) : (
          <ul>
            {records.map((record) => (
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
    </div>
  );
}
