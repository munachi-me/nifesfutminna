import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, Stat, StatusBadge } from "@/components/ui";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { RichText } from "@/components/content/RichText";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can, programScope } from "@/lib/rbac/authorize";
import { openSessionAction, closeSessionAction, reopenSessionAction, deleteStoredFileAction, updateProgramAction } from "@/app/admin/actions";
import { formatBytes } from "@/lib/storage";
import { attachmentSummaries } from "@/lib/content/attachments";
import { ProgramImage } from "@/components/media/ProgramImage";
import { programImageId } from "@/components/programs/ProgramCard";
import { RowActionExternalLink, RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { formatDateTimeInput, formatDateTimeWAT } from "@/lib/datetime";
import { getProgramAttendanceSummary } from "@/modules/attendance/program-attendance-summary.service";

function inputDate(date: Date): string {
  return formatDateTimeInput(date);
}

export default async function ProgramDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ error?: string; session?: string; reopened?: string; closed?: string; deleted?: string; attachmentFailures?: string; edit?: string; updated?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { programId } = await params;
  const query = await searchParams;

  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      campus: true,
      unit: { include: { campus: true } },
      family: { include: { identity: true, campus: true } },
      dcgGroup: { include: { campus: true } },
      announcement: { include: { files: true } },
      files: true,
      attendanceSessions: {
        include: { qrToken: true, _count: { select: { records: true, corrections: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });
  if (!program) notFound();

  const scope = programScope(program);
  const allowed =
    can(actor, "programs:manage", scope) ||
    can(actor, "programs:approve", scope) ||
    can(actor, "attendance:manage", scope) ||
    can(actor, "dcg:manage", { campusId: program.campusId ?? undefined }) ||
    can(actor, "system:manage", {});
  if (!allowed) return <Notice tone="error">You do not have access to this program.</Notice>;

  const canManage = can(actor, "programs:manage", scope);
  const editOpen = query.edit === "1" && canManage;
  const canAnnounce = program.announcement && can(actor, "announcements:manage", scope);
  const canAttendance = can(actor, "attendance:manage", scope) || can(actor, "system:manage", {});
  const [summary, activity] = await Promise.all([
    getProgramAttendanceSummary(program.id),
    prisma.auditLog.findMany({
      where: { entityId: { in: [program.id, ...program.attendanceSessions.map((session) => session.id)] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { actor: { select: { name: true } } },
    }),
  ]);

  const campusLabel = program.campus?.name
    ?? program.unit?.campus.name
    ?? program.family?.campus.name
    ?? program.dcgGroup?.campus.name
    ?? "Campus not set";
  const targetLabel = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? "Campus-wide";
  const audienceLabel = `${program.scope.toLowerCase()} · ${targetLabel}`;
  const imageId = programImageId(program.files);
  const kpis = summary ?? {
    eligible: 0,
    eligibleParticipants: 0,
    sessions: program.attendanceSessions.length,
    present: 0,
    absent: 0,
    excused: 0,
    pending: 0,
    percentage: null,
  };

  return (
    <div className="space-y-5">
      <div className="relative aspect-[16/6] min-h-[190px] w-full overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface-muted)]">
        <ProgramImage title={program.title} src={imageId ? `/api/files/${imageId}` : null} priority sizes="(min-width: 1280px) 1100px, 100vw" />
        <div className="absolute left-4 top-4 flex flex-wrap items-center gap-2">
          <span className="rounded-full bg-[var(--app-surface)] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-secondary)] shadow-sm">
            {program.scope.toLowerCase()}
          </span>
          <StatusBadge status={program.status} />
        </div>
      </div>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--app-text-subtle)]">Program operations</p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[var(--app-text)] sm:text-[28px]">{program.title}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-[11px] font-medium text-[var(--app-text-muted)]">
            <span>{campusLabel}</span>
            <span aria-hidden>·</span>
            <span>{audienceLabel}</span>
            <span aria-hidden>·</span>
            <span>{program.venue ?? "Venue not set"}</span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canAttendance ? (
            <Link href={`${base}/attendance?program=${program.id}`} className="btn-primary">
              <Icon name="attendance" className="h-4 w-4" /> Attendance workspace
            </Link>
          ) : null}
          <ExportLinks type="attendance" params={{ program: program.id }} label="Export attendance" />
          <Link href={`${base}/programs`} className="btn-secondary">All programs</Link>
        </div>
      </div>

      {query.error ? <Notice tone="error">Action failed ({query.error}).</Notice> : null}
      {query.session ? <Notice tone="success">Attendance session opened.</Notice> : null}
      {query.reopened ? <Notice tone="success">Attendance session reopened.</Notice> : null}
      {query.closed ? <Notice tone="success">Attendance session closed.</Notice> : null}
      {query.deleted ? <Notice tone="success">File deleted from Cloudinary and the database.</Notice> : null}
      {query.updated ? <Notice tone="success">Program details updated.</Notice> : null}
      {query.attachmentFailures ? <Notice tone="info">{query.attachmentFailures} attachment(s) could not be uploaded.</Notice> : null}

      {editOpen ? (
        <Card id="edit-program" title="Edit program details" description="Changes are re-authorized against this program's campus, forum or unit scope.">
          <form action={updateProgramAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="programId" value={program.id} />
            <label className="field-label sm:col-span-2">Title<input name="title" required defaultValue={program.title} className="field" /></label>
            <label className="field-label">Visibility
              <select name="visibility" defaultValue={program.visibility} className="field">
                <option value="MEMBERS">Members</option>
                <option value="PUBLIC">Public</option>
              </select>
            </label>
            <label className="field-label">Venue<input name="venue" defaultValue={program.venue ?? ""} className="field" /></label>
            <label className="field-label sm:col-span-2">Description<textarea name="description" rows={4} defaultValue={program.description ?? ""} className="field" /></label>
            <label className="field-label">Starts at<input name="startsAt" type="datetime-local" required defaultValue={inputDate(program.startsAt)} className="field" /></label>
            <label className="field-label">Ends at<input name="endsAt" type="datetime-local" defaultValue={program.endsAt ? inputDate(program.endsAt) : ""} className="field" /></label>
            <label className="field-label">Capacity<input name="capacity" type="number" min={1} defaultValue={program.capacity ?? ""} className="field" /></label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]"><input name="requiresRegistration" type="checkbox" defaultChecked={program.requiresRegistration} /> Requires registration</label>
            <div className="flex flex-wrap gap-2 border-t border-[var(--app-border)] pt-3 sm:col-span-2">
              <PendingButton label="Save changes" pendingLabel="Saving…" className="btn-primary" />
              <Link href={`${base}/programs/${program.id}`} className="btn-secondary">Cancel</Link>
            </div>
          </form>
        </Card>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 xl:grid-cols-7">
        <Stat label="Eligible" value={kpis.eligibleParticipants} hint="Current audience" />
        <Stat label="Sessions" value={kpis.sessions} hint="Attendance sessions" />
        <Stat label="Present" value={kpis.present} hint="Recorded check-ins" />
        <Stat label="Absent" value={kpis.absent} hint="Marked absent" />
        <Stat label="Pending" value={kpis.pending} hint="Unmarked slots" />
        <Stat label="Excused" value={kpis.excused} hint="Excluded from rate" />
        <Stat label="Attendance" value={kpis.percentage === null ? "N/A" : `${kpis.percentage}%`} hint="Present / eligible" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card title="Program overview" description="Dates, venue, audience and current operational status.">
            <dl className="grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Starts</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{formatDateTimeWAT(program.startsAt)}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Ends</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{program.endsAt ? formatDateTimeWAT(program.endsAt) : "Not set"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Venue</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{program.venue ?? "Not set"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Campus</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{campusLabel}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Audience</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{audienceLabel}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Visibility</dt><dd className="mt-1 capitalize text-[var(--app-text-secondary)]">{program.visibility.toLowerCase()}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Registration</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{program.requiresRegistration ? "Required" : "Not required"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Capacity</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{program.capacity ?? "Not set"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Created</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{formatDateTimeWAT(program.createdAt)}</dd></div>
            </dl>
            {program.description ? (
              <div className="mt-4 border-t border-[var(--app-border)] pt-4 text-sm leading-6 text-[var(--app-text-secondary)]">
                <RichText value={program.description} />
              </div>
            ) : null}
          </Card>

          <Card title="Linked announcement" description="The announcement is the communication layer; the program remains the operational record.">
            {program.announcement ? (
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-semibold text-[var(--app-text)]">{program.announcement.title}</p>
                  <StatusBadge status={program.announcement.status} />
                </div>
                <p className="mt-1 text-xs text-[var(--app-text-muted)]">{program.announcement.audience.replaceAll("_", " ").toLowerCase()} · linked automatically</p>
                <div className="mt-3"><RichText value={program.announcement.body} /></div>
                {program.announcement.files.length > 0 ? (
                  <div className="mt-3"><AttachmentGallery files={attachmentSummaries(program.announcement.files)} variant="compact" tone="app" /></div>
                ) : null}
                {canAnnounce ? <Link href={`${base}/announcements`} className="mt-3 inline-block text-xs font-semibold text-[var(--app-link)] hover:underline">Manage announcement</Link> : null}
              </div>
            ) : (
              <div>
                <EmptyState message="This program has no linked announcement." />
                {can(actor, "announcements:manage", scope) ? <p className="mt-2 text-xs text-[var(--app-text-muted)]">Create one from the announcements composer and select this program, or edit the program to add a linked announcement.</p> : null}
              </div>
            )}
          </Card>

          <Card title="Attachments" description="Images and documents uploaded through the shared storage module.">
            {program.files.length === 0 ? <EmptyState message="No program attachments." /> : (
              <div className="space-y-3">
                <AttachmentGallery files={attachmentSummaries(program.files)} variant="full" tone="app" />
                {can(actor, "files:manage", scope) || can(actor, "system:manage", {}) ? (
                  <ul className="divide-y divide-[var(--app-border)] border-t border-[var(--app-border)] pt-2 text-xs">
                    {program.files.map((file) => (
                      <li key={file.id} className="flex flex-wrap items-center justify-between gap-2 py-1.5">
                        <span className="min-w-0 truncate text-[var(--app-text-muted)]">{file.originalName} · {formatBytes(file.sizeBytes)}</span>
                        <form action={deleteStoredFileAction}>
                          <input type="hidden" name="fileId" value={file.id} />
                          <input type="hidden" name="returnTo" value={`${base}/programs/${program.id}`} />
                          <ConfirmSubmit label="Delete"
                            pendingLabel="Deleting…" confirmLabel="Delete file" title="Delete this file?" description={`“${file.originalName}” will be removed from Cloudinary only after the provider confirms deletion.`} className="btn-danger-soft px-2 py-0.5 text-[10px]" icon="trash" />
                        </form>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            )}
          </Card>

          <Card title="Attendance sessions" description="Each session has one static QR token for its whole window. Sessions reference the program directly.">
            {canAttendance ? (
              <form action={openSessionAction} className="mb-4 grid gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)]/40 p-3 sm:grid-cols-2 lg:grid-cols-4">
                <input type="hidden" name="programId" value={program.id} />
                <input type="hidden" name="returnTo" value="program" />
                <label className="field-label">Window starts<input name="windowStart" type="datetime-local" required defaultValue={inputDate(program.startsAt)} className="field" /></label>
                <label className="field-label">Window ends<input name="windowEnd" type="datetime-local" required defaultValue={inputDate(program.endsAt ?? program.startsAt)} className="field" /></label>
                <label className="field-label">Session title<input name="title" placeholder="Day 1" className="field" /></label>
                <div className="flex items-end"><PendingButton label="Open session" pendingLabel="Opening…" className="btn-primary w-full" /></div>
              </form>
            ) : null}
            {program.attendanceSessions.length === 0 ? <EmptyState message="No attendance sessions yet." /> : (
              <div className="app-table-wrap">
                <table className="app-table min-w-[880px]">
                  <thead>
                    <tr><th className="app-action-col"><span className="sr-only">Actions</span></th><th>Session</th><th>Window</th><th>Status</th><th>Records</th><th>Corrections</th></tr>
                  </thead>
                  <tbody>
                    {program.attendanceSessions.map((session) => (
                      <tr key={session.id}>
                        <td className="app-action-cell">
                          <RowActionMenu label={`Actions for ${session.title ?? "attendance session"}`}>
                            <RowActionLink href={`${base}/attendance/${session.id}`} icon="eye">Open register</RowActionLink>
                            <RowActionSeparator />
                            <RowActionExternalLink href={`/api/exports/attendance?format=csv&session=${session.id}`} icon="download">Export CSV</RowActionExternalLink>
                            <RowActionExternalLink href={`/api/exports/attendance?format=xlsx&session=${session.id}`} icon="download">Export Excel</RowActionExternalLink>
                            <RowActionExternalLink href={`/api/exports/attendance?format=pdf&session=${session.id}`} icon="download">Export PDF</RowActionExternalLink>
                            {session.status === "OPEN" || session.status === "CLOSED" ? <RowActionSeparator /> : null}
                            {session.status === "OPEN" ? (
                              <form action={closeSessionAction} data-row-menu-keep-open>
                                <input type="hidden" name="sessionId" value={session.id} />
                                <input type="hidden" name="returnTo" value={`/admin/programs/${program.id}`} />
                                <PendingButton label="Close session" pendingLabel="Closing…" variant="plain" className="app-menu-item app-menu-warning w-full justify-start">
                                  <Icon name="close" className="h-4 w-4" /> Close session
                                </PendingButton>
                              </form>
                            ) : session.status === "CLOSED" ? (
                              <form action={reopenSessionAction}>
                                <input type="hidden" name="sessionId" value={session.id} />
                                <input type="hidden" name="programId" value={program.id} />
                                <input type="hidden" name="returnTo" value={`/admin/programs/${program.id}`} />
                                <PendingButton label="Reopen session" pendingLabel="Reopening…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                  <Icon name="check" className="h-4 w-4" /> Reopen session
                                </PendingButton>
                              </form>
                            ) : null}
                          </RowActionMenu>
                        </td>
                        <td className="max-w-[15rem]"><span className="block truncate font-semibold text-[var(--app-text)]">{session.title ?? "Attendance session"}</span></td>
                        <td className="whitespace-nowrap text-[11px] text-[var(--app-text-muted)]">{formatDateTimeWAT(session.windowStart)} → {formatDateTimeWAT(session.windowEnd)}</td>
                        <td><StatusBadge status={session.status} /></td>
                        <td>{session._count.records}</td>
                        <td>{session._count.corrections}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card title="Activity history" description="Recent audited changes for this program and its sessions.">
            {activity.length === 0 ? <EmptyState message="No recorded activity." /> : (
              <ul className="space-y-3 text-sm">
                {activity.map((entry) => (
                  <li key={entry.id}>
                    <p className="font-medium text-[var(--app-text-secondary)]">{entry.action}</p>
                    <p className="text-xs text-[var(--app-text-muted)]">{entry.actor?.name ?? entry.actorLabel ?? "System"} · {formatDateTimeWAT(entry.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
          <Card title="Reports" description="Downloads obey the same scope checks as this page.">
            <div className="grid gap-2">
              <ExportLinks type="attendance" params={{ program: program.id }} label="Attendance" />
              <ExportLinks type="programs" params={{ program: program.id }} label="Program log" />
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
