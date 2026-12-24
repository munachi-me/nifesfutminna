import Image from "next/image";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { campusShortName } from "@/lib/campus-label";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, Stat, StatusBadge } from "@/components/ui";
import { can, programScope } from "@/lib/rbac/authorize";
import { checkInUrl } from "@/modules/attendance/attendance.service";
import { attendanceErrorMessage } from "@/modules/attendance/attendance.rules";
import { bulkMarkAttendanceAction, closeSessionAction, correctAttendanceAction, markAttendanceAction, reopenSessionAction } from "@/app/admin/actions";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { PendingButton } from "@/components/PendingButton";
import { RowActionGroupLabel, RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { formatDateTimeWAT } from "@/lib/datetime";
import { MemberReference } from "@/components/members/MemberReference";
import { ProgramImage } from "@/components/media/ProgramImage";
import { programImageId } from "@/components/programs/ProgramCard";
import { Icon } from "@/components/dashboard/Icon";
import { listProgramAudience } from "@/modules/programs/program-audience.service";
import { countAttendanceStatuses, summarizeAttendance } from "@/modules/attendance/attendance-summary";
import { BulkActionBar } from "@/components/app/BulkActionBar";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";

const STATUS_FILTERS = new Set(["present", "absent", "excused", "unmarked"]);

export default async function SessionDetail({
  params,
  searchParams,
}: {
  params: Promise<{ sessionId: string }>;
  searchParams: Promise<{ closed?: string; reopened?: string; marked?: string; corrected?: string; error?: string; q?: string; status?: string; bulk?: string; bulkFailed?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { sessionId } = await params;
  const query = await searchParams;
  const { closed, reopened, marked, corrected, error, bulk, bulkFailed } = query;
  const search = query.q?.trim() ?? "";
  const statusFilter = STATUS_FILTERS.has(query.status ?? "") ? query.status : "";

  const session = await prisma.attendanceSession.findUnique({
    where: { id: sessionId },
    include: {
      qrToken: true,
      program: {
        include: {
          campus: true,
          unit: { include: { campus: true } },
          family: { include: { identity: true, campus: true } },
          dcgGroup: { include: { campus: true } },
          files: true,
        },
      },
      records: { orderBy: { createdAt: "desc" } },
      corrections: { include: { actor: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
    },
  });
  if (!session) notFound();

  const scope = programScope(session.program);
  const allowed =
    can(actor, "attendance:manage", scope) ||
    (session.program.scope === "DCG" && can(actor, "dcg:manage", { campusId: session.program.campusId ?? undefined })) ||
    can(actor, "system:manage");
  if (!allowed) return <Notice tone="error">You do not have access to this session.</Notice>;

  const [eligible, token] = await Promise.all([
    listProgramAudience(session.program),
    Promise.resolve(session.qrToken?.token),
  ]);
  const qrDataUrl = token ? await QRCode.toDataURL(checkInUrl(token), { margin: 1, width: 320 }) : null;
  const eligibleIds = new Set(eligible.map((member) => member.id));
  const recordsByUser = new Map(session.records.filter((record) => eligibleIds.has(record.userId)).map((record) => [record.userId, record]));
  const summary = summarizeAttendance(eligible.length, countAttendanceStatuses(recordsByUser.values()));
  const unmarked = eligible.filter((member) => !recordsByUser.has(member.id));
  const campusLabel = campusShortName(
    session.program.campus?.name
      ?? session.program.unit?.campus.name
      ?? session.program.family?.campus.name
      ?? session.program.dcgGroup?.campus.name,
  ) ?? "Campus not set";
  const imageId = programImageId(session.program.files);

  const rows = eligible
    .map((member) => ({ member, record: recordsByUser.get(member.id) ?? null }))
    .filter(({ member, record }) => {
      if (search) {
        const haystack = [member.name, member.department, member.academicLevel, member.campus?.key].filter(Boolean).join(" ").toLowerCase();
        if (!haystack.includes(search.toLowerCase())) return false;
      }
      if (!statusFilter) return true;
      if (statusFilter === "unmarked") return !record;
      return record?.status.toLowerCase() === statusFilter;
    });

  return (
    <div className="space-y-5">
      <section className="app-panel overflow-hidden">
        <div className="grid md:grid-cols-[260px_minmax(0,1fr)]">
          <div className="relative min-h-[170px] bg-[var(--app-surface-muted)] md:min-h-full">
            <ProgramImage
              title={session.program.title}
              src={imageId ? `/api/files/${imageId}` : null}
              priority
              sizes="(min-width: 768px) 260px, 100vw"
            />
          </div>
          <div className="p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--app-text-subtle)]">Attendance session</p>
                <h1 className="mt-1 text-xl font-semibold tracking-tight text-[var(--app-text)] sm:text-2xl">
                  {session.title ?? session.program.title}
                </h1>
                <p className="mt-1 text-xs text-[var(--app-text-muted)]">{session.program.title}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <ExportLinks type="attendance" params={{ session: session.id }} />
                <Link href={`${base}/programs/${session.programId}`} className="btn-secondary text-xs">
                  <Icon name="programs" className="h-3.5 w-3.5" /> Open program
                </Link>
                {session.status === "OPEN" ? (
                  <form action={closeSessionAction} data-row-menu-keep-open>
                    <input type="hidden" name="sessionId" value={session.id} />
                    <PendingButton label="Close session" pendingLabel="Closing…" variant="secondary" className="text-xs">
                      <Icon name="close" className="h-3.5 w-3.5" /> Close session
                    </PendingButton>
                  </form>
                ) : session.status === "CLOSED" ? (
                  <form action={reopenSessionAction}>
                    <input type="hidden" name="sessionId" value={session.id} />
                    <input type="hidden" name="programId" value={session.programId} />
                    <PendingButton label="Reopen session" pendingLabel="Reopening…" variant="secondary" className="text-xs">
                      <Icon name="check" className="h-3.5 w-3.5" /> Reopen session
                    </PendingButton>
                  </form>
                ) : null}
              </div>
            </div>

            <dl className="mt-4 grid gap-x-5 gap-y-2 text-xs sm:grid-cols-2 xl:grid-cols-4">
              <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Date &amp; time</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{formatDateTimeWAT(session.windowStart)} → {formatDateTimeWAT(session.windowEnd)}</dd></div>
              <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Venue</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{session.program.venue ?? "Not set"}</dd></div>
              <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Campus</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{campusLabel}</dd></div>
              <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Session status</dt><dd className="mt-0.5"><StatusBadge status={session.status} /></dd></div>
            </dl>
          </div>
        </div>
      </section>

      {closed ? <Notice tone="success">Session closed.</Notice> : null}
      {reopened ? <Notice tone="success">Session reopened.</Notice> : null}
      {marked ? <Notice tone="success">Attendance marked.</Notice> : null}
      {corrected ? <Notice tone="success">Correction recorded.</Notice> : null}
      {error ? <Notice tone="error">{attendanceErrorMessage(error)}</Notice> : null}
      {bulk !== undefined ? (
        <Notice tone={Number(bulkFailed) > 0 ? "warning" : "success"}>
          {bulk} attendance record{bulk === "1" ? "" : "s"} marked{Number(bulkFailed) > 0 ? `; ${bulkFailed} could not be changed.` : "."}
        </Notice>
      ) : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
        <Stat label="Eligible" value={summary.eligible} hint="Program audience" />
        <Stat label="Present" value={summary.present} hint="Checked in" />
        <Stat label="Absent" value={summary.absent} hint="Marked absent" />
        <Stat label="Pending" value={summary.pending} hint="Not marked" />
        <Stat label="Excused" value={summary.excused} hint="Excluded from rate" />
        <Stat label="Attendance" value={summary.percentage === null ? "N/A" : `${summary.percentage}%`} hint="Present / eligible" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <section className="app-panel overflow-hidden" aria-labelledby="roster-heading">
          <div className="app-panel-header">
            <div>
              <h2 id="roster-heading" className="app-panel-title">Attendance checking list</h2>
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">One compact row per eligible member. Ineligible members are never counted as absent.</p>
            </div>
            <span className="rounded-full bg-[var(--app-surface-muted)] px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text-muted)]">{rows.length} shown</span>
          </div>
          <form action={`${base}/attendance/${session.id}`} className="app-toolbar" role="search">
            <label className="field-label text-xs">
              Search
              <span className="relative mt-1 block">
                <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-subtle)]" />
                <input name="q" defaultValue={search} placeholder="Name, department or level" className="field mt-0 pl-8 text-xs" />
              </span>
            </label>
            <label className="field-label text-xs">
              Status
              <select name="status" defaultValue={statusFilter} className="field mt-1 text-xs">
                <option value="">All statuses</option>
                <option value="present">Present ({summary.present})</option>
                <option value="absent">Absent ({summary.absent})</option>
                <option value="excused">Excused ({summary.excused})</option>
                <option value="unmarked">Unmarked ({summary.pending})</option>
              </select>
            </label>
            <button type="submit" className="btn-secondary app-filter-trigger text-xs">Apply</button>
            {search || statusFilter ? <Link href={`${base}/attendance/${session.id}`} className="btn-ghost text-xs">Clear</Link> : null}
          </form>

          <BulkActionBar
            formId="attendance-bulk-form"
            selectedName="memberId"
            action={bulkMarkAttendanceAction}
            noun="members"
            returnTo={`${base}/attendance/${session.id}`}
            fields={{ sessionId: session.id }}
            actions={[{ label: "Mark present", value: "PRESENT", icon: "check" }]}
          />

          {rows.length === 0 ? <EmptyState message="No eligible members match these filters." /> : (
            <div className="app-table-wrap">
              <table className="app-table min-w-[980px]">
                <thead>
                  <tr><th className="w-8"><SelectAllCheckbox name="memberId" label="Select all unmarked members" /></th><th>Member</th><th>Status</th><th>Check-in</th><th>Method</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
                </thead>
                <tbody>
                  {rows.map(({ member, record }) => (
                    <ClickableTableRow key={member.id} href={`${base}/members/${member.id}`}>
                      <td className="w-8">
                        {!record ? (
                          <input type="checkbox" form="attendance-bulk-form" name="memberId" value={member.id} aria-label={`Select ${member.name}`} className="h-4 w-4" />
                        ) : null}
                      </td>

                      <td>
                        <MemberReference
                          href={`${base}/members/${member.id}`}
                          name={member.name}
                          photoUrl={member.photoFileId ? `/api/members/${member.id}/photo` : null}
                          meta={[member.department, member.academicLevel ? `${member.academicLevel}L` : null, member.campus?.key].filter(Boolean).join(" · ") || "Profile details not set"}
                        />
                      </td>
                      <td>
                        {record ? <StatusBadge status={record.status} /> : (
                          <span className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-md bg-[var(--app-surface-muted)] px-2 py-0.5 text-[10px] font-semibold text-[var(--app-text-muted)] ring-1 ring-inset ring-[var(--app-border)]">
                            <span className="h-1 w-1 rounded-full bg-current" aria-hidden /> unmarked
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-[11px] text-[var(--app-text-muted)]">{record ? formatDateTimeWAT(record.createdAt) : "—"}</td>
                      <td className="text-[11px] capitalize text-[var(--app-text-muted)]">{record?.markedVia.toLowerCase() ?? "—"}</td>
                    <td className="app-action-cell">
                        <RowActionMenu label={`Attendance actions for ${member.name}`}>
                          {record ? (
                            <>
                              <RowActionGroupLabel>Correct record</RowActionGroupLabel>
                              <form action={correctAttendanceAction} className="space-y-2 p-1.5">
                                <input type="hidden" name="recordId" value={record.id} />
                                <input type="hidden" name="sessionId" value={session.id} />
                                <select name="newStatus" defaultValue={record.status} className="field text-xs">
                                  <option value="PRESENT">Present</option>
                                  <option value="ABSENT">Absent</option>
                                  <option value="EXCUSED">Excused</option>
                                </select>
                                <input name="reason" placeholder="Reason (optional)" className="field text-xs" />
                                <PendingButton label="Save correction" pendingLabel="Saving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                  <Icon name="check" className="h-4 w-4" /> Save correction
                                </PendingButton>
                              </form>
                              <RowActionSeparator />
                              <RowActionLink href={`${base}/members/${member.id}`} icon="eye">View member</RowActionLink>
                            </>
                          ) : (
                            <form action={markAttendanceAction}>
                              <input type="hidden" name="sessionId" value={session.id} />
                              <input type="hidden" name="userId" value={member.id} />
                              <PendingButton label="Mark present" pendingLabel="Marking…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                <Icon name="check" className="h-4 w-4" /> Mark present
                              </PendingButton>
                            </form>
                          )}
                        </RowActionMenu>
                      </td>
                    </ClickableTableRow>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="space-y-5">
          <Card title="Static event QR code">
            {qrDataUrl ? (
              <div>
                <Image src={qrDataUrl} alt="Attendance QR code" width={256} height={256} unoptimized className="h-52 w-52" />
                <p className="mt-2 break-all font-mono text-[10px] text-[var(--app-text-muted)]">{token}</p>
                <p className="mt-1 text-[10px] text-[var(--app-text-subtle)]">This token stays the same for the whole event and is tied to this session only.</p>
              </div>
            ) : <EmptyState message="No QR token for this session." />}
          </Card>

          <Card title="Manual attendance marking" description="Only the program audience is eligible. Every mark is audited.">
            <form action={markAttendanceAction} className="space-y-2">
              <input type="hidden" name="sessionId" value={session.id} />
              <select name="userId" required className="field text-xs">
                <option value="">Select eligible member</option>
                {unmarked.map((member) => (
                  <option key={member.id} value={member.id}>{member.name}</option>
                ))}
              </select>
              <PendingButton label="Mark present" pendingLabel="Marking…" className="w-full text-xs" />
            </form>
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
