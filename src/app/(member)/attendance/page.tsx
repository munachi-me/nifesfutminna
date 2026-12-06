import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { memberAttendanceWhere } from "@/modules/attendance/attendance.rules";
import { checkInAction } from "../actions";

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; checkedin?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { token, checkedin, error } = await searchParams;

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
        title="Your check-in history"
        description="Attendance records are private to you and authorized administrators."
      />
      {checkedin === "1" ? <Notice tone="success">Check-in complete. Your attendance has been recorded.</Notice> : null}
      {error ? <Notice tone="error">Check-in failed ({error}).</Notice> : null}

      <Card title="Check in with event code">
        <form action={checkInAction} className="flex flex-wrap items-end gap-2">
          <label className="text-sm">
            Event token
            <input name="token" defaultValue={token ?? ""} required className="field font-mono text-xs sm:w-72" />
          </label>
          <button className="btn-primary">Check in</button>
        </form>
        <p className="mt-2 text-xs text-[var(--app-text-muted)]">
          Scan the event QR code to open this page with the token filled in. The token stays the same for the whole event.
        </p>
      </Card>

      <Card title="My attendance history">
        {records.length === 0 ? <EmptyState message="No attendance records yet." /> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {records.map((record) => (
              <li key={record.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{record.session.program.title}</span>
                <span className="text-[var(--app-text-muted)]">
                  {record.createdAt.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })} WAT · {record.markedVia.toLowerCase()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
