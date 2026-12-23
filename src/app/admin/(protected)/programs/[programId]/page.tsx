import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { campusShortName } from "@/lib/campus-label";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, Stat, StatusBadge } from "@/components/ui";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { RichText } from "@/components/content/RichText";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can, programScope } from "@/lib/rbac/authorize";
import {
  approveProgramAction,
  cancelProgramAction,
  closeSessionAction,
  deleteProgramAction,
  deleteStoredFileAction,
  openSessionAction,
  reopenSessionAction,
  updateProgramAction,
} from "@/app/admin/actions";
import { formatBytes } from "@/lib/storage";
import { attachmentSummaries } from "@/lib/content/attachments";
import { ProgramImage } from "@/components/media/ProgramImage";
import { CrudDialogTrigger } from "@/components/crud/CrudDialogTrigger";
import { EntityFormDialog } from "@/components/crud/EntityFormDialog";
import { FormField, FormGrid } from "@/components/crud/FormField";
import { programImageId } from "@/components/programs/ProgramCard";
import {
  RowActionExternalLink,
  RowActionGroupLabel,
  RowActionLink,
  RowActionMenu,
  RowActionNote,
  RowActionSeparator,
} from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { formatDateTimeInput, formatDateTimeWAT } from "@/lib/datetime";
import { getProgramAttendanceSummary } from "@/modules/attendance/program-attendance-summary.service";

function inputDate(date: Date): string {
  return formatDateTimeInput(date);
}

function HeroMeta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-3 py-2">
      <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</dt>
      <dd className="mt-1 break-words text-[11px] font-semibold leading-4 text-[var(--app-text-secondary)]">{value}</dd>
    </div>
  );
}

export default async function ProgramDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ programId: string }>;
  searchParams: Promise<{ error?: string; session?: string; reopened?: string; closed?: string; deleted?: string; attachmentFailures?: string; updated?: string }>;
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
      sessions: { include: { campus: true }, orderBy: { startsAt: "asc" } },
      attendanceSessions: {
        include: { qrToken: true, _count: { select: { records: true, corrections: true } } },
        orderBy: { createdAt: "desc" },
      },
      _count: { select: { registrations: true, attendanceSessions: true } },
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
  const canApprove = can(actor, "programs:approve", scope) && program.status === "SCHEDULED";
  const canDelete = can(actor, "system:manage", {});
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

  const programCampusKey = program.campus?.key
    ?? program.unit?.campus.key
    ?? program.family?.campus.key
    ?? program.dcgGroup?.campus.key
    ?? null;
  const campusLabel = campusShortName(
    program.campus?.name
      ?? program.unit?.campus.name
      ?? program.family?.campus.name
      ?? program.dcgGroup?.campus.name,
  ) ?? "Campus not set";
  const targetLabel = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? "Campus-wide";
  const audienceLabel = `${program.scope.toLowerCase()} · ${targetLabel}`;
  const imageId = programImageId(program.files);
  const imageFile = program.files.find((file) => file.id === imageId);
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`${base}/programs`} className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-link)] hover:underline">
          <Icon name="arrowLeft" className="h-3.5 w-3.5" /> All programs
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {canAttendance ? (
            <Link href={`${base}/attendance?program=${program.id}`} className="btn-primary">
              <Icon name="attendance" className="h-4 w-4" /> Attendance workspace
            </Link>
          ) : null}
          <RowActionMenu label={`Actions for ${program.title}`}>
            <RowActionGroupLabel>Program</RowActionGroupLabel>
            <RowActionLink href={`${base}/programs`} icon="arrowLeft">All programs</RowActionLink>
            {canManage ? (
              <CrudDialogTrigger
                className="app-menu-item w-full justify-start"
                icon="pencil"
                dialog={{
                  kind: "form",
                  title: `Edit ${program.title}`,
                  description: "Changes are re-authorized against this program's campus, forum or unit scope.",
                  action: updateProgramAction,
                  submitLabel: "Save changes",
                  pendingLabel: "Saving…",
                  size: "xl",
                  content: (
                    <>
                      <input type="hidden" name="programId" value={program.id} />
                      {programCampusKey ? <input type="hidden" name="campusKey" value={programCampusKey} /> : null}
                      <FormGrid>
                        <FormField label="Title" required className="sm:col-span-2">
                          <input name="title" required defaultValue={program.title} className="field" />
                        </FormField>
                        <FormField label="Visibility">
                          <select name="visibility" defaultValue={program.visibility} className="field">
                            <option value="MEMBERS">Members</option>
                            <option value="PUBLIC">Public</option>
                          </select>
                        </FormField>
                        <FormField label="Venue">
                          <input name="venue" defaultValue={program.venue ?? ""} className="field" />
                        </FormField>
                        <FormField label="Description" className="sm:col-span-2">
                          <textarea name="description" rows={4} defaultValue={program.description ?? ""} className="field" />
                        </FormField>
                        <FormField label="Starts at" required>
                          <input name="startsAt" type="datetime-local" required defaultValue={inputDate(program.startsAt)} className="field" />
                        </FormField>
                        <FormField label="Ends at">
                          <input name="endsAt" type="datetime-local" defaultValue={program.endsAt ? inputDate(program.endsAt) : ""} className="field" />
                        </FormField>
                        <FormField label="Capacity">
                          <input name="capacity" type="number" min={1} defaultValue={program.capacity ?? ""} className="field" />
                        </FormField>
                        <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
                          <input name="requiresRegistration" type="checkbox" defaultChecked={program.requiresRegistration} /> Requires registration
                        </label>
                      </FormGrid>
                    </>
                  ),
                }}
              >
                Edit program details
              </CrudDialogTrigger>
            ) : null}
            {canAnnounce ? <RowActionLink href={`${base}/announcements`} icon="announcements">Manage linked announcement</RowActionLink> : null}
            <RowActionSeparator />
            <RowActionGroupLabel>Status</RowActionGroupLabel>
            {canApprove ? (
              <form action={approveProgramAction}>
                <input type="hidden" name="programId" value={program.id} />
                {programCampusKey ? <input type="hidden" name="campusKey" value={programCampusKey} /> : null}
                <input type="hidden" name="approve" value="true" />
                <PendingButton label="Approve program" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                  <Icon name="check" className="h-4 w-4" /> Approve program
                </PendingButton>
              </form>
            ) : null}
            {canManage && program.status !== "CANCELLED" ? (
              <form action={cancelProgramAction} data-row-menu-keep-open>
                <input type="hidden" name="programId" value={program.id} />
                {programCampusKey ? <input type="hidden" name="campusKey" value={programCampusKey} /> : null}
                <input type="hidden" name="status" value="CANCELLED" />
                <ConfirmSubmit
                  label="Cancel program"
                  pendingLabel="Cancelling…"
                  confirmLabel="Cancel program"
                  title="Cancel this program?"
                  description={`“${program.title}” will be marked cancelled. Existing registrations and attendance history are retained.`}
                  className="app-menu-item app-menu-warning w-full justify-start"
                  icon="close"
                />
              </form>
            ) : null}
            {canDelete ? (
              program._count.attendanceSessions > 0 ? (
                <RowActionNote>Permanent deletion is unavailable because this program has attendance history. Cancel it to keep those records.</RowActionNote>
              ) : (
                <form action={deleteProgramAction} data-row-menu-keep-open>
                  <input type="hidden" name="programId" value={program.id} />
                {programCampusKey ? <input type="hidden" name="campusKey" value={programCampusKey} /> : null}
                  <ConfirmSubmit
                    label="Delete program"
                    pendingLabel="Deleting…"
                    confirmLabel="Delete permanently"
                    title="Delete this program permanently?"
                    description={`“${program.title}” will be removed with ${program._count.registrations} registration(s). This cannot be undone.`}
                    className="app-menu-item app-menu-danger w-full justify-start"
                    icon="trash"
                  />
                </form>
              )
            ) : null}
          </RowActionMenu>
        </div>
      </div>

      {query.error ? <Notice tone="error">Action failed ({query.error}).</Notice> : null}
      {query.session ? <Notice tone="success">Attendance session opened.</Notice> : null}
      {query.reopened ? <Notice tone="success">Attendance session reopened.</Notice> : null}
      {query.closed ? <Notice tone="success">Attendance session closed.</Notice> : null}
      {query.deleted ? <Notice tone="success">File deleted from Cloudinary and the database.</Notice> : null}
      {query.updated ? <Notice tone="success">Program details updated.</Notice> : null}
      {query.attachmentFailures ? <Notice tone="info">{query.attachmentFailures} attachment(s) could not be uploaded.</Notice> : null}

      <section className="overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-[0_1px_2px_rgba(17,16,22,0.04)]">
        <div className="grid lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)]">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[var(--app-surface-muted)] lg:aspect-auto lg:min-h-[320px]">
            {imageFile ? (
              <a href={`/api/files/${imageFile.id}`} target="_blank" rel="noreferrer" aria-label={`Open image ${imageFile.originalName}`} className="absolute inset-0 z-10 block">
                <ProgramImage title={program.title} src={`/api/files/${imageFile.id}`} priority fit="contain" sizes="(min-width: 1280px) 620px, 100vw" />
              </a>
            ) : (
              <ProgramImage title={program.title} src={null} priority fit="contain" sizes="(min-width: 1280px) 620px, 100vw" />
            )}
            <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2 sm:left-4 sm:top-4">
              <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface)]/95 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-secondary)] shadow-sm backdrop-blur-sm">
                {program.scope.toLowerCase()}
              </span>
              <StatusBadge status={program.status} />
            </div>
          </div>
          <div className="flex flex-col justify-between gap-5 p-5 sm:p-6">
            <div>
              <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--app-text-subtle)]">Program operations</p>
              <h1 className="mt-1.5 text-2xl font-semibold leading-tight tracking-tight text-[var(--app-text)] sm:text-[30px]">{program.title}</h1>
              <dl className="mt-4 grid gap-2 sm:grid-cols-2">
                <HeroMeta label="Starts" value={formatDateTimeWAT(program.startsAt)} />
                <HeroMeta label="Ends" value={program.endsAt ? formatDateTimeWAT(program.endsAt) : "Not set"} />
                <HeroMeta label="Venue" value={program.venue ?? "Not set"} />
                <HeroMeta label="Campus" value={campusLabel} />
                <div className="sm:col-span-2"><HeroMeta label="Audience" value={audienceLabel} /></div>
              </dl>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-[var(--app-border)] pt-4">
              <ExportLinks type="attendance" params={{ program: program.id }} label="Export attendance" />
              <Link href={`${base}/programs`} className="btn-secondary">All programs</Link>
            </div>
          </div>
        </div>
      </section>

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
          <Card title="Campus sessions" description="A shared programme can hold separate GK and Bosso sessions, or one joint session.">
            {program.sessions.length === 0 ? (
              <EmptyState message="No campus sessions have been configured." />
            ) : (
              <div className="app-table-wrap">
                <table className="app-table min-w-[640px]">
                  <thead>
                    <tr><th>Campus</th><th>Session</th><th>Starts</th><th>Venue</th><th>Attendance</th></tr>
                  </thead>
                  <tbody>
                    {program.sessions.map((session) => (
                      <tr key={session.id}>
                        <td><span className="font-semibold text-[var(--app-text)]">{session.campus?.key ?? "Joint"}</span></td>
                        <td>{session.title ?? "Main session"}</td>
                        <td className="whitespace-nowrap text-[var(--app-text-muted)]">{formatDateTimeWAT(session.startsAt)}</td>
                        <td>{session.venue ?? "—"}</td>
                        <td><StatusBadge status={session.attendanceEnabled ? "OPEN" : "CLOSED"} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          <Card title="About this program" description="The event narrative and public-facing details.">
            {program.description ? <RichText value={program.description} /> : <EmptyState message="No program description has been added yet." />}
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

          <Card
            title="Attendance sessions"
            description="Each session has one static QR token for its whole window. Sessions reference the program directly."
            action={canAttendance ? (
              <EntityFormDialog
                triggerLabel="Open session"
                triggerIcon="plus"
                triggerVariant="primary"
                title="Open an attendance session"
                description="Set the check-in window. The event QR code stays static for the whole session."
                action={openSessionAction}
                submitLabel="Open session"
                pendingLabel="Opening…"
                size="lg"
              >
                <input type="hidden" name="programId" value={program.id} />
                {programCampusKey ? <input type="hidden" name="campusKey" value={programCampusKey} /> : null}
                <input type="hidden" name="returnTo" value="program" />
                {program.sessions.length > 0 ? (
                  <label className="field-label">Session
                    <select name="programSessionId" required className="field" defaultValue={program.sessions[0]?.id}>
                      {program.sessions.map((session) => (
                        <option key={session.id} value={session.id}>
                          {session.campus?.key ?? "Joint"} · {session.title ?? formatDateTimeWAT(session.startsAt)}
                        </option>
                      ))}
                    </select>
                  </label>
                ) : null}
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="field-label">Window starts<input name="windowStart" type="datetime-local" required defaultValue={inputDate(program.startsAt)} className="field" /></label>
                  <label className="field-label">Window ends<input name="windowEnd" type="datetime-local" required defaultValue={inputDate(program.endsAt ?? program.startsAt)} className="field" /></label>
                </div>
                <label className="field-label">Session title<input name="title" placeholder="Day 1" className="field" /></label>
              </EntityFormDialog>
            ) : undefined}
          >
            {program.attendanceSessions.length === 0 ? <EmptyState message="No attendance sessions yet." /> : (
              <div className="app-table-wrap">
                <table className="app-table min-w-[880px]">
                  <thead>
                    <tr><th>Session</th><th>Window</th><th>Status</th><th>Records</th><th>Corrections</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
                  </thead>
                  <tbody>
                    {program.attendanceSessions.map((session) => (
                      <tr key={session.id}>

                        <td className="max-w-[15rem]"><span className="block truncate font-semibold text-[var(--app-text)]">{session.title ?? "Attendance session"}</span></td>
                        <td className="whitespace-nowrap text-[11px] text-[var(--app-text-muted)]">{formatDateTimeWAT(session.windowStart)} → {formatDateTimeWAT(session.windowEnd)}</td>
                        <td><StatusBadge status={session.status} /></td>
                        <td>{session._count.records}</td>
                        <td>{session._count.corrections}</td>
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
                {programCampusKey ? <input type="hidden" name="campusKey" value={programCampusKey} /> : null}
                                <input type="hidden" name="returnTo" value={`/admin/programs/${program.id}`} />
                                <PendingButton label="Reopen session" pendingLabel="Reopening…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                  <Icon name="check" className="h-4 w-4" /> Reopen session
                                </PendingButton>
                              </form>
                            ) : null}
                          </RowActionMenu>
                        </td>
                    </tr>
                    ))}
                  </tbody>
                </table>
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
        </div>

        <aside className="space-y-5">
          <Card title="Program details" description="Administrative fields not shown in the event hero.">
            <dl className="grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2 xl:grid-cols-1">
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Visibility</dt><dd className="mt-1 capitalize text-[var(--app-text-secondary)]">{program.visibility.toLowerCase()}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Registration</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{program.requiresRegistration ? "Required" : "Not required"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Capacity</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{program.capacity ?? "Not set"}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Registered</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{program._count.registrations}</dd></div>
              <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Created</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{formatDateTimeWAT(program.createdAt)}</dd></div>
            </dl>
          </Card>

          <Card title="Reports" description="Downloads obey the same scope checks as this page.">
            <div className="grid gap-2">
              <ExportLinks type="attendance" params={{ program: program.id }} label="Attendance" />
              <ExportLinks type="programs" params={{ program: program.id }} label="Program log" />
            </div>
          </Card>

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
        </aside>
      </div>
    </div>
  );
}
