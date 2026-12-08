import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { can, programScope } from "@/lib/rbac/authorize";
import { checkInUrl } from "@/modules/attendance/attendance.service";
import { attendanceErrorMessage } from "@/modules/attendance/attendance.rules";
import { closeSessionAction, correctAttendanceAction, markAttendanceAction } from "@/app/admin/actions";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { PendingButton } from "@/components/PendingButton";
import { formatDateTimeWAT } from "@/lib/datetime";
import { AttendanceKpi } from "@/components/members/AttendanceKpi";
import { EMPTY_ATTENDANCE_KPI, getAttendanceKpis } from "@/modules/attendance/attendance-kpi.service";

export default async function SessionDetail({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ closed?: string; marked?: string; corrected?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { sessionId } = await params;
  const { closed, marked, corrected, error } = await searchParams;

  const session = await prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    include: {
      qrToken: true,
      program: { include: { unit: true, family: { include: { identity: true } }, dcgGroup: true } },
      records: { include: { user: { select: { id: true, name: true } } }, orderBy: { createdAt: "desc" } },
      corrections: { include: { actor: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!session) notFound();

  const scope = programScope(session.program);
  const allowed =
    can(actor, "attendance:manage", scope) ||
    (session.program.scope === "DCG" && can(actor, "dcg:manage", { campusId: session.program.campusId ?? undefined })) ||
    can(actor, "system:manage");
  if (!allowed) return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have access to this session.</p>;

  const attendance = await getAttendanceKpis(
    session.records.map((record) => record.user.id),
    session.program.campusId ? { campusId: session.program.campusId } : {},
  );
  const token = session.qrToken?.token;
  const qrDataUrl = token ? await QRCode.toDataURL(checkInUrl(token), { margin: 1, width: 320 }) : null;
  const checkedInIds = new Set(session.records.map((record) => record.userId));

  const eligible = await (async () => {
    switch (session.program.scope) {
      case "CAMPUS":
        return prisma.user.findMany({ where: { campusId: session.program.campusId ?? "none", status: "ACTIVE" }, select: { id: true, name: true }, orderBy: { name: "asc" } });
      case "UNIT":
        return (await prisma.unitMembership.findMany({ where: { unitId: session.program.unitId ?? "none", status: "ACTIVE" }, include: { user: { select: { id: true, name: true } } } })).map((m) => m.user);
      case "FAMILY":
        return (await prisma.familyMembership.findMany({ where: { familyId: session.program.familyId ?? "none", status: "ACTIVE" }, include: { user: { select: { id: true, name: true } } } })).map((m) => m.user);
      case "DCG":
        return (await prisma.dcgMembership.findMany({ where: { dcgGroupId: session.program.dcgGroupId ?? "none" }, include: { user: { select: { id: true, name: true } } } })).map((m) => m.user);
      default:
        return [];
    }
  })();

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{session.title ?? session.program.title}</h1>
          <p className="text-sm text-slate-600">
            {session.program.scope.toLowerCase()} · {session.status.toLowerCase()} ·{" "}
            {formatDateTimeWAT(session.windowStart)} → {formatDateTimeWAT(session.windowEnd)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <ExportLinks type="attendance" params={{ session: session.id }} />
          <Link href={`${base}/programs/${session.programId}`} className="btn-secondary text-xs">Open program</Link>
        </div>
      </div>
      {closed ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Session closed.</p> : null}
      {marked ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Attendance marked.</p> : null}
      {corrected ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Correction recorded.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">{attendanceErrorMessage(error)}</p> : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Static event QR code">
          {qrDataUrl ? (
            <div>
              <Image src={qrDataUrl} alt="Attendance QR code" width={256} height={256} unoptimized className="h-64 w-64" />
              <p className="mt-2 break-all font-mono text-xs text-slate-500">{token}</p>
              <p className="mt-1 text-xs text-slate-400">This token stays the same for the whole event. It is tied to this session only.</p>
            </div>
          ) : <EmptyState message="No QR token for this session." />}
          {session.status === "OPEN" ? (
            <form action={closeSessionAction} className="mt-3">
              <input type="hidden" name="sessionId" value={session.id} />
              <PendingButton label="Close session" pendingLabel="Closing…" variant="secondary" className="px-3 py-1.5 text-sm" />
            </form>
          ) : null}
        </Card>

        <Card title="Manual attendance marking">
          <form action={markAttendanceAction} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="sessionId" value={session.id} />
            <select name="userId" required className="rounded-md border border-slate-300 p-1.5 text-sm">
              <option value="">Select eligible member</option>
              {eligible.filter((member) => !checkedInIds.has(member.id)).map((member) => (
                <option key={member.id} value={member.id}>{member.name}</option>
              ))}
            </select>
            <PendingButton label="Mark present" pendingLabel="Marking…" className="px-3 py-1.5 text-sm" />
          </form>
          <p className="mt-2 text-xs text-slate-400">Manual marking is limited to the program audience and is audited.</p>
        </Card>
      </div>

      <Card title={`Check-ins (${session.records.length})`}>
        {session.records.length === 0 ? <EmptyState message="No check-ins yet." /> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {session.records.map((record) => (
              <li key={record.id} className="py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-center gap-3">{record.user.name}<AttendanceKpi kpi={attendance.get(record.user.id) ?? EMPTY_ATTENDANCE_KPI} compact /></span>
                  <span className="text-xs text-slate-500">
                    {formatDateTimeWAT(record.createdAt)} · {record.markedVia.toLowerCase()} · {record.status.toLowerCase()}
                  </span>
                </div>
                <form action={correctAttendanceAction} className="mt-1 flex flex-wrap items-center gap-2">
                  <input type="hidden" name="recordId" value={record.id} />
                  <input type="hidden" name="sessionId" value={session.id} />
                  <select name="newStatus" defaultValue={record.status} className="rounded-md border border-slate-300 p-1 text-xs">
                    <option value="EXCUSED">Excused</option>
                    <option value="ABSENT">Absent</option>
                    <option value="PRESENT">Present</option>
                  </select>
                  <input name="reason" required placeholder="Correction reason" className="w-40 rounded-md border border-slate-300 p-1 text-xs" />
                  <PendingButton label="Correct" pendingLabel="Correcting…" variant="plain" className="app-link-action text-xs" />
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Correction history">
        {session.corrections.length === 0 ? <EmptyState message="No corrections." /> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {session.corrections.map((correction) => (
              <li key={correction.id} className="py-2">
                <p>{correction.beforeStatus} → {correction.afterStatus} by {correction.actor?.name ?? "System administrator"}</p>
                <p className="text-xs text-slate-500">{correction.reason}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
