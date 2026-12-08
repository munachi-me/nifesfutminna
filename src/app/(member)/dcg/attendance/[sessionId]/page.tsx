import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { MemberAvatar } from "@/components/MemberAvatar";
import { can, programScope } from "@/lib/rbac/authorize";
import { formatDateTimeWAT } from "@/lib/datetime";
import { attendanceErrorMessage } from "@/modules/attendance/attendance.rules";
import { checkInUrl } from "@/modules/attendance/attendance.service";
import { countAttendanceStatuses, summarizeAttendance } from "@/modules/attendance/attendance-summary";
import { listProgramAudience } from "@/modules/programs/program-audience.service";
import { canManageDcgMeetings } from "@/modules/dcg/dcg.service";
import {
  closeDcgSessionAction,
  correctDcgAttendanceAction,
  markDcgAttendanceAction,
} from "../../../actions";

export default async function DcgAttendancePage({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ error?: string; closed?: string; marked?: string; corrected?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { sessionId } = await params;
  const query = await searchParams;

  const session = await prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    include: {
      qrToken: true,
      program: { include: { dcgGroup: true } },
      records: { orderBy: { createdAt: "desc" } },
      corrections: { include: { actor: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!session || session.program.scope !== "DCG" || !session.program.dcgGroupId) notFound();

  const allowed =
    (await canManageDcgMeetings(actor, session.program.dcgGroup!)) ||
    can(actor, "attendance:manage", programScope(session.program)) ||
    can(actor, "system:manage");
  if (!allowed) return <Notice tone="error">You do not have access to this DCG attendance session.</Notice>;

  const [eligible, token] = await Promise.all([
    listProgramAudience(session.program),
    Promise.resolve(session.qrToken?.token),
  ]);
  const qrDataUrl = token ? await QRCode.toDataURL(checkInUrl(token), { margin: 1, width: 320 }) : null;
  const eligibleIds = new Set(eligible.map((member) => member.id));
  const recordsByUser = new Map(session.records.filter((record) => eligibleIds.has(record.userId)).map((record) => [record.userId, record]));
  const summary = summarizeAttendance(eligible.length, countAttendanceStatuses(recordsByUser.values()));
  const unmarked = eligible.filter((member) => !recordsByUser.has(member.id));
  const rows = eligible.map((member) => ({ member, record: recordsByUser.get(member.id) ?? null }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="DCG attendance"
        title={session.title ?? session.program.title}
        description={`${session.program.dcgGroup?.name ?? "DCG cell"} · ${formatDateTimeWAT(session.windowStart)} → ${formatDateTimeWAT(session.windowEnd)}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`/dcg/${session.program.dcgGroupId}`} className="btn-secondary text-xs">Back to cell</Link>
            <StatusBadge status={session.status} />
          </div>
        }
      />
      {query.error ? <Notice tone="error">{attendanceErrorMessage(query.error)}</Notice> : null}
      {query.closed ? <Notice tone="success">Session closed.</Notice> : null}
      {query.marked ? <Notice tone="success">Attendance marked.</Notice> : null}
      {query.corrected ? <Notice tone="success">Correction recorded.</Notice> : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Stat label="Eligible" value={summary.eligible} hint="Cell members" />
        <Stat label="Present" value={summary.present} hint="Checked in" />
        <Stat label="Absent" value={summary.absent} hint="Marked absent" />
        <Stat label="Pending" value={summary.pending} hint="Not marked" />
        <Stat label="Excused" value={summary.excused} hint="Excluded from rate" />
        <Stat label="Attendance" value={summary.percentage === null ? "N/A" : `${summary.percentage}%`} hint="Present / eligible" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card title="Checking list" description="Only active cell members are eligible. Duplicate check-ins are rejected.">
          {rows.length === 0 ? <EmptyState message="No eligible members." /> : (
            <div className="overflow-x-auto">
              <table className="app-table min-w-[720px]">
                <thead><tr><th>Member</th><th>Status</th><th>Check-in</th><th>Method</th><th>Actions</th></tr></thead>
                <tbody>
                  {rows.map(({ member, record }) => (
                    <tr key={member.id}>
                      <td>
                        <div className="flex items-center gap-2">
                          <MemberAvatar name={member.name} src={member.photoFileId ? `/api/members/${member.id}/photo` : null} size="xs" />
                          <div>
                            <p className="text-xs font-semibold text-[var(--app-text)]">{member.name}</p>
                            <p className="text-[10px] text-[var(--app-text-muted)]">{[member.department, member.academicLevel ? `${member.academicLevel}L` : null].filter(Boolean).join(" · ")}</p>
                          </div>
                        </div>
                      </td>
                      <td>{record ? <StatusBadge status={record.status} /> : <span className="text-[10px] text-[var(--app-text-muted)]">Unmarked</span>}</td>
                      <td className="whitespace-nowrap text-[11px] text-[var(--app-text-muted)]">{record ? formatDateTimeWAT(record.createdAt) : "—"}</td>
                      <td className="text-[11px] capitalize text-[var(--app-text-muted)]">{record?.markedVia.toLowerCase() ?? "—"}</td>
                      <td>
                        {record ? (
                          <form action={correctDcgAttendanceAction} className="flex flex-wrap items-center gap-1">
                            <input type="hidden" name="sessionId" value={session.id} />
                            <input type="hidden" name="recordId" value={record.id} />
                            <select name="newStatus" defaultValue={record.status} className="field min-w-24 text-xs">
                              <option value="PRESENT">Present</option>
                              <option value="ABSENT">Absent</option>
                              <option value="EXCUSED">Excused</option>
                            </select>
                            <input name="reason" placeholder="Reason" className="field min-w-28 text-xs" />
                            <PendingButton label="Correct" pendingLabel="Saving…" variant="secondary" className="text-xs" />
                          </form>
                        ) : (
                          <form action={markDcgAttendanceAction}>
                            <input type="hidden" name="sessionId" value={session.id} />
                            <input type="hidden" name="userId" value={member.id} />
                            <PendingButton label="Mark present" pendingLabel="Marking…" className="text-xs" />
                          </form>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <aside className="space-y-5">
          <Card title="Static event QR code" description="The token stays the same for this event. It is not a fraud-proof control by itself.">
            {qrDataUrl ? (
              <div>
                <Image src={qrDataUrl} alt="Attendance QR code" width={256} height={256} unoptimized className="h-52 w-52" />
                <p className="mt-2 break-all font-mono text-[10px] text-[var(--app-text-muted)]">{token}</p>
              </div>
            ) : <EmptyState message="No QR token for this session." />}
          </Card>

          {session.status === "OPEN" ? (
            <Card title="Session controls">
              <form action={closeDcgSessionAction}>
                <input type="hidden" name="sessionId" value={session.id} />
                <input type="hidden" name="groupId" value={session.program.dcgGroupId} />
                <PendingButton label="Close session" pendingLabel="Closing…" variant="secondary" className="w-full text-xs" />
              </form>
            </Card>
          ) : null}

          <Card title="Manual marking" description="Only unmarked eligible members are listed.">
            {unmarked.length === 0 ? <EmptyState message="Everyone eligible has been marked." /> : (
              <form action={markDcgAttendanceAction} className="space-y-2">
                <input type="hidden" name="sessionId" value={session.id} />
                <select name="userId" required className="field text-xs">
                  <option value="">Select member</option>
                  {unmarked.map((member) => (
                    <option key={member.id} value={member.id}>{member.name}</option>
                  ))}
                </select>
                <PendingButton label="Mark present" pendingLabel="Marking…" className="w-full text-xs" />
              </form>
            )}
          </Card>

          <Card title="Correction history">
            {session.corrections.length === 0 ? <EmptyState message="No corrections." /> : (
              <ul className="divide-y divide-[var(--app-border)] text-xs">
                {session.corrections.map((correction) => (
                  <li key={correction.id} className="py-2 first:pt-0 last:pb-0">
                    <p className="font-medium text-[var(--app-text-secondary)]">{correction.beforeStatus} → {correction.afterStatus}</p>
                    <p className="mt-0.5 text-[var(--app-text-muted)]">{correction.reason}</p>
                    <p className="mt-0.5 text-[10px] text-[var(--app-text-subtle)]">{correction.actor?.name ?? "System administrator"} · {formatDateTimeWAT(correction.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
