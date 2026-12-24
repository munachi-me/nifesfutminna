import Link from "next/link";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, Stat } from "@/components/ui";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { listSessionsForActor } from "@/modules/attendance/attendance.service";
import { attendanceErrorMessage } from "@/modules/attendance/attendance.rules";
import { closeSessionAction, openSessionAction, reopenSessionAction } from "@/app/admin/actions";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { PendingButton } from "@/components/PendingButton";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { formatDateTimeWAT } from "@/lib/datetime";
import { aggregateAttendanceKpis, EMPTY_ATTENDANCE_KPI, getAttendanceKpis } from "@/modules/attendance/attendance-kpi.service";
import { RowActionExternalLink, RowActionGroupLabel, RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { EntityFormDialog } from "@/components/crud/EntityFormDialog";

export default async function AdminAttendance({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; program?: string; q?: string; status?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["attendance:manage", "attendance:mark", "attendance:correct"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have attendance management access.</p>;
  }
  const { campus: campusKey, error, program, q, status: rawStatus } = await searchParams;
  const search = q?.trim() ?? "";
  const sessionStatus = ["OPEN", "CLOSED", "SCHEDULED"].includes(rawStatus ?? "") ? rawStatus : "";

  const campusContext = await resolveCampusContext(actor, ["attendance:manage", "attendance:mark", "attendance:correct"], campusKey);
  const selectedCampus = campusContext.selected;
  const sessions = await listSessionsForActor(actor, { campusId: selectedCampus?.id });
  const filteredSessions = sessions.filter((session) => {
    if (sessionStatus && session.status !== sessionStatus) return false;
    if (!search) return true;
    const haystack = [session.title, session.program.title, session.program.venue].filter(Boolean).join(" ").toLowerCase();
    return haystack.includes(search.toLowerCase());
  });
  const sessionStats = {
    open: sessions.filter((session) => session.status === "OPEN").length,
    checkIns: sessions.reduce((total, session) => total + session._count.records, 0),
    corrections: sessions.reduce((total, session) => total + session._count.corrections, 0),
  };
  const campusIds = campusIdsFor(actor, ["attendance:manage", "attendance:mark", "attendance:correct"]);
  const unitIds = unitIdsFor(actor, ["attendance:manage", "attendance:mark", "attendance:correct"]);
  const familyIds = familyIdsFor(actor, ["attendance:manage", "attendance:mark", "attendance:correct"]);
  const attendanceMembers = selectedCampus
    ? await prisma.user.findMany({ where: { campusId: selectedCampus.id, status: "ACTIVE" }, select: { id: true } })
    : [];
  const campusAttendance = selectedCampus
    ? aggregateAttendanceKpis((await getAttendanceKpis(attendanceMembers.map((member) => member.id), { campusId: selectedCampus.id })).values())
    : EMPTY_ATTENDANCE_KPI;
  const programs = await prisma.program.findMany({
    where: {
      AND: [
        ...(can(actor, "attendance:manage", {}) ? [] : [{
          OR: [
            { campusId: { in: campusIds.length ? campusIds : ["none"] } },
            { unitId: { in: unitIds.length ? unitIds : ["none"] } },
            { familyId: { in: familyIds.length ? familyIds : ["none"] } },
          ],
        }]),
        ...(selectedCampus ? [{
          OR: [
            { campusId: selectedCampus.id },
            { unit: { campusId: selectedCampus.id } },
            { family: { campusId: selectedCampus.id } },
            { dcgGroup: { campusId: selectedCampus.id } },
          ],
        }] : []),
      ],
    },
    include: {
      campus: { select: { key: true } },
      unit: { select: { campus: { select: { key: true } } } },
      family: { select: { campus: { select: { key: true } } } },
    },
    orderBy: { startsAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Attendance"
        description="Static event QR, manual marking and audited corrections."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <EntityFormDialog
              triggerLabel="Open attendance session"
              triggerIcon="plus"
              triggerVariant="primary"
              title="Open an attendance session"
              description="Bind a check-in window to a program. The event QR code stays static for the whole session."
              action={openSessionAction}
              submitLabel="Open session"
              pendingLabel="Opening…"
              size="lg"
            >
              <label className="field-label">
                Program
                <select name="programId" required defaultValue={program ?? ""} className="field">
                  <option value="">Select program</option>
                  {programs.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} ({item.campus?.key ?? item.unit?.campus.key ?? item.family?.campus.key ?? "Both campuses"} · {item.scope.toLowerCase()})
                    </option>
                  ))}
                </select>
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="field-label">
                  Window starts
                  <input name="windowStart" type="datetime-local" required className="field" />
                </label>
                <label className="field-label">
                  Window ends
                  <input name="windowEnd" type="datetime-local" required className="field" />
                </label>
              </div>
              <label className="field-label">
                Session title (optional)
                <input name="title" className="field" />
              </label>
              <p className="text-xs leading-5 text-[var(--app-text-muted)]">
                QR check-in reduces paperwork but does not by itself prove physical presence. Shared-IP anomalies are flagged for review.
              </p>
            </EntityFormDialog>
            <Link className="text-sm font-semibold text-[var(--app-link)] hover:underline" href={`${base}/attendance/follow-up`}>Follow-up</Link>
            <ExportLinks type="attendance" params={{ program }} />
          </div>
        }
      />
      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/attendance`}
        params={{ program }}
        canSwitch={campusContext.canSwitch}
      />
      {error ? <Notice tone="error">{attendanceErrorMessage(error)}</Notice> : null}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
        <Stat label="Sessions" value={sessions.length} hint="In this campus context" />
        <Stat label="Open now" value={sessionStats.open} hint="Accepting check-ins" />
        <Stat label="Check-ins" value={sessionStats.checkIns} hint="Recorded across sessions" />
        <Stat label="Corrections" value={sessionStats.corrections} hint="Audited changes" />
        <Stat label="Attendance" value={campusAttendance.percentage === null ? "N/A" : `${campusAttendance.percentage}%`} hint="Campus consistency" />
      </div>

      <Card title="Sessions">
        <form action={`${base}/attendance`} className="app-toolbar" role="search">
          <label className="field-label text-xs">
            Search
            <span className="relative mt-1 block">
              <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-subtle)]" />
              <input name="q" defaultValue={search} placeholder="Session, program or venue" className="field mt-0 pl-8 text-xs" />
            </span>
          </label>
          <label className="field-label text-xs">
            Status
            <select name="status" defaultValue={sessionStatus} className="field mt-1 text-xs">
              <option value="">All statuses</option>
              <option value="OPEN">Open</option>
              <option value="CLOSED">Closed</option>
              <option value="SCHEDULED">Scheduled</option>
            </select>
          </label>
          <button type="submit" className="btn-secondary app-filter-trigger text-xs">Apply</button>
          {search || sessionStatus ? <Link href={`${base}/attendance`} className="btn-ghost text-xs">Clear</Link> : null}
        </form>
        {filteredSessions.length === 0 ? <EmptyState message={sessions.length === 0 ? "No attendance sessions in this campus context." : "No sessions match these filters."} /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[900px]">
              <thead><tr><th>Session</th><th>Program</th><th>Campus</th><th>Window</th><th>Status</th><th>Check-ins</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
              <tbody>
                {filteredSessions.map((session) => (
                  <ClickableTableRow key={session.id} href={`${base}/attendance/${session.id}`}>

                    <td className="font-semibold text-[var(--app-text)]"><Link href={`${base}/attendance/${session.id}`} className="hover:text-[var(--app-link)]">{session.title ?? session.program.title}</Link></td>
                    <td>{session.program.title}</td>
                    <td>{session.program.campus?.key ?? session.program.unit?.campus.key ?? session.program.family?.campus.key ?? "Both"}</td>
                    <td className="text-[11px] text-[var(--app-text-muted)]">{formatDateTimeWAT(session.windowStart)} → {formatDateTimeWAT(session.windowEnd)}</td>
                    <td className="whitespace-nowrap">{session.status.toLowerCase()}</td>
                    <td>{session._count.records} <span className="text-[var(--app-text-subtle)]">· {session._count.corrections} corrections</span></td>
                  <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${session.title ?? session.program.title}`}>
                        <RowActionLink href={`${base}/attendance/${session.id}`} icon="eye">Open register</RowActionLink>
                        <RowActionLink href={`${base}/programs/${session.programId}`} icon="programs">Open program</RowActionLink>
                        <RowActionSeparator />
                        <RowActionGroupLabel>Session</RowActionGroupLabel>
                        {session.status === "OPEN" ? (
                          <form action={closeSessionAction} data-row-menu-keep-open>
                            <input type="hidden" name="sessionId" value={session.id} />
                            <input type="hidden" name="programId" value={session.programId} />
                            <input type="hidden" name="returnTo" value={`${base}/attendance`} />
                            <ConfirmSubmit
                              label="Close check-in"
                              pendingLabel="Closing…"
                              confirmLabel="Close check-in"
                              title="Close this check-in session?"
                              description="Members will no longer be able to check in to this session. Authorized administrators can still correct records."
                              className="app-menu-item w-full justify-start"
                              icon="check"
                            />
                          </form>
                        ) : (
                          <form action={reopenSessionAction}>
                            <input type="hidden" name="sessionId" value={session.id} />
                            <input type="hidden" name="returnTo" value={`${base}/attendance`} />
                            <PendingButton label="Reopen check-in" pendingLabel="Reopening…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                              <Icon name="check" className="h-4 w-4" /> Reopen check-in
                            </PendingButton>
                          </form>
                        )}
                        <RowActionSeparator />
                        <RowActionGroupLabel>Export</RowActionGroupLabel>
                        <RowActionExternalLink href={`/api/exports/attendance?format=csv&session=${session.id}`} icon="download">Export CSV</RowActionExternalLink>
                        <RowActionExternalLink href={`/api/exports/attendance?format=xlsx&session=${session.id}`} icon="download">Export Excel</RowActionExternalLink>
                        <RowActionExternalLink href={`/api/exports/attendance?format=pdf&session=${session.id}`} icon="download">Export PDF</RowActionExternalLink>
                      </RowActionMenu>
                    </td>
                    </ClickableTableRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
