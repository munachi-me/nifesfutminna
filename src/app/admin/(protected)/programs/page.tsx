import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { approveProgramAction, cancelProgramAction, createProgramAction, deleteProgramAction, updateProgramAction } from "@/app/admin/actions";
import { ProgramComposer } from "@/components/content/ProgramComposer";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { formatDateTimeInput, formatDateTimeWAT } from "@/lib/datetime";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { RowActionLink, RowActionMenu } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { ProgramImage } from "@/components/media/ProgramImage";
import { programImageId } from "@/components/programs/ProgramCard";

const PROGRAM_STATUSES = ["SCHEDULED", "ONGOING", "COMPLETED", "CANCELLED"] as const;

function inputDate(date: Date): string {
  return formatDateTimeInput(date);
}

export default async function AdminPrograms({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; deleted?: string; q?: string; status?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])) {
    return <Notice tone="error">You do not have program management access.</Notice>;
  }
  const { campus: campusKey, error, deleted, q, status: rawStatus } = await searchParams;
  const search = q?.trim() ?? "";
  const status = (PROGRAM_STATUSES as readonly string[]).includes(rawStatus ?? "") ? (rawStatus as (typeof PROGRAM_STATUSES)[number]) : "";

  const system = can(actor, "programs:manage", {});
  const canDelete = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, ["programs:manage"]);
  const unitIds = unitIdsFor(actor, ["programs:manage"]);
  const familyIds = familyIdsFor(actor, ["programs:manage"]);
  const canCreate = hasPermissionAssignment(actor, ["programs:manage"]);
  const campusContext = await resolveCampusContext(actor, ["programs:manage", "programs:approve"], campusKey);
  const selectedCampus = campusContext.selected;
  const scopeFilter = system
    ? {}
    : {
        OR: [
          ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
          ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
        ],
      };

  const [programs, campuses, units, families, dcgGroups] = await Promise.all([
    prisma.program.findMany({
      where: {
        AND: [
          scopeFilter,
          ...(selectedCampus ? [{ OR: [
            { campusId: selectedCampus.id },
            { unit: { campusId: selectedCampus.id } },
            { family: { campusId: selectedCampus.id } },
            { dcgGroup: { campusId: selectedCampus.id } },
          ] }] : []),
          ...(search ? [{ OR: [
            { title: { contains: search, mode: "insensitive" as const } },
            { venue: { contains: search, mode: "insensitive" as const } },
          ] }] : []),
          ...(status ? [{ status }] : []),
        ],
      },
      include: {
        campus: { select: { key: true, name: true } },
        unit: { include: { campus: { select: { key: true, name: true } } } },
        family: { include: { identity: true, campus: { select: { key: true, name: true } } } },
        dcgGroup: { include: { campus: { select: { key: true, name: true } } } },
        files: { select: { id: true, mimeType: true } },
        _count: { select: { registrations: true, attendanceSessions: true } },
      },
      orderBy: { startsAt: "desc" },
      take: 100,
    }),
    prisma.campus.findMany({ where: selectedCampus ? { id: selectedCampus.id } : { id: { in: campusIds.length ? campusIds : ["none"] } }, orderBy: { sortOrder: "asc" } }),
    prisma.unit.findMany({
      where: {
        isActive: true,
        ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
        ...(system ? {} : { OR: [...(unitIds.length ? [{ id: { in: unitIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] }),
      },
      include: { campus: true },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: {
        isActive: true,
        ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
        ...(system ? {} : { OR: [...(familyIds.length ? [{ id: { in: familyIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] }),
      },
      include: { identity: true, campus: true },
      orderBy: { academicLevel: "asc" },
    }),
    prisma.dcgGroup.findMany({ where: { isActive: true, ...(selectedCampus ? { campusId: selectedCampus.id } : {}), ...(system ? {} : { campusId: { in: campusIds.length ? campusIds : ["none"] } }) }, include: { campus: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Programs"
        description="Titles are free text. The Cardinal Programs list is reference material, not a required dropdown. Every create and update is scope-checked on the server."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <ExportLinks type="programs" />
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{programs.length} in scope</span>
            {canCreate ? (
              <a href="#create-program" className="btn-primary text-xs">
                <Icon name="plus" className="h-3.5 w-3.5" /> Create program
              </a>
            ) : null}
          </div>
        }
      />
      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/programs`}
        canSwitch={campusContext.canSwitch}
      />
      {error ? <Notice tone="error">That program change could not be saved ({error}).</Notice> : null}
      {deleted ? <Notice tone="success">Program deleted with its dependent registrations and attendance records. Attachment cleanup runs in the background.</Notice> : null}

      {canCreate ? (
        <ProgramComposer
          action={createProgramAction}
          campuses={campuses.map((campus) => ({ id: campus.id, name: campus.name }))}
          units={units.map((unit) => ({ id: unit.id, name: `${unit.name} (${unit.campus.key})` }))}
          families={families.map((family) => ({ id: family.id, name: `${family.identity.name} (${family.campus.key})` }))}
          dcgGroups={dcgGroups.map((group) => ({ id: group.id, name: group.name }))}
          defaultCampusId={selectedCampus?.id}
        />
      ) : null}

      <Card title="Programs in this campus context" description="One compact row per program. Open the row actions for approval, editing, attendance and deletion.">
        <form action={`${base}/programs`} className="app-toolbar" role="search">
          {selectedCampus ? <input type="hidden" name="campus" value={selectedCampus.key.toLowerCase()} /> : null}
          <label className="field-label text-xs">
            Search
            <span className="relative mt-1 block">
              <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[var(--app-text-subtle)]" />
              <input name="q" defaultValue={search} placeholder="Title or venue" className="field mt-0 pl-8 text-xs" />
            </span>
          </label>
          <label className="field-label text-xs">
            Status
            <select name="status" defaultValue={status} className="field mt-1 text-xs">
              <option value="">All statuses</option>
              {PROGRAM_STATUSES.map((item) => <option key={item} value={item}>{item.toLowerCase()}</option>)}
            </select>
          </label>
          <button type="submit" className="btn-secondary app-filter-trigger text-xs">Apply</button>
          {search || status ? <Link href={`${base}/programs${selectedCampus ? `?campus=${selectedCampus.key.toLowerCase()}` : ""}`} className="btn-ghost text-xs">Clear</Link> : null}
        </form>
        {programs.length === 0 ? <EmptyState message="No programs in this campus context." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[1120px]">
              <thead>
                <tr><th>Program</th><th>Scope</th><th>Campus</th><th>Starts</th><th>Status</th><th>Activity</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {programs.map((program) => {
                  const campusKey = program.campus?.key ?? program.unit?.campus.key ?? program.family?.campus.key ?? program.dcgGroup?.campus.key ?? "Both";
                  const target = program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus-wide";
                  const imageId = programImageId(program.files);
                  return (
                    <tr key={program.id}>
                      <td className="max-w-[20rem]">
                        <div className="flex items-center gap-3">
                          <span className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)]">
                            <ProgramImage title={program.title} src={imageId ? `/api/files/${imageId}` : null} sizes="56px" />
                          </span>
                          <span className="block truncate font-semibold text-[var(--app-text)]" title={program.title}>{program.title}</span>
                        </div>
                      </td>
                      <td className="max-w-[15rem]">
                        <span className="block truncate" title={`${program.scope.toLowerCase()} · ${target}`}>{program.scope.toLowerCase()} · {target}</span>
                      </td>
                      <td>{campusKey}</td>
                      <td className="whitespace-nowrap text-[var(--app-text-muted)]">{formatDateTimeWAT(program.startsAt)}</td>
                      <td><StatusBadge status={program.status} /></td>
                      <td className="whitespace-nowrap text-[var(--app-text-muted)]">{program._count.registrations} regs · {program._count.attendanceSessions} sessions</td>
                      <td className="text-right">
                        <RowActionMenu label={`Actions for ${program.title}`} menuWidth={380}>
                          <RowActionLink href={`${base}/programs/${program.id}`} icon="eye">Open program</RowActionLink>
                          <RowActionLink href={`${base}/attendance?program=${program.id}`} icon="attendance">Attendance</RowActionLink>
                          {can(actor, "programs:approve", { campusId: program.campusId ?? undefined }) && program.status === "SCHEDULED" ? (
                            <form action={approveProgramAction} className="p-1">
                              <input type="hidden" name="programId" value={program.id} />
                              <input type="hidden" name="approve" value="true" />
                              <PendingButton label="Approve program" pendingLabel="Saving…" variant="secondary" className="w-full justify-start px-2 py-1.5 text-xs">
                                <Icon name="check" className="h-4 w-4" /> Approve program
                              </PendingButton>
                            </form>
                          ) : null}
                          <form action={cancelProgramAction} data-row-menu-keep-open className="p-1">
                            <input type="hidden" name="programId" value={program.id} />
                            <input type="hidden" name="status" value="CANCELLED" />
                            <ConfirmSubmit
                              label="Cancel program"
                              pendingLabel="Cancelling…"
                              confirmLabel="Cancel program"
                              title="Cancel this program?"
                              description={`“${program.title}” will be marked cancelled. Existing registrations and attendance history are retained.`}
                              className="app-menu-item w-full justify-start px-2 py-1.5 text-left text-xs font-semibold"
                              icon="close"
                            />
                          </form>
                          {hasPermissionAssignment(actor, ["programs:manage"]) ? (
                            <details>
                              <summary className="app-menu-item cursor-pointer list-none">
                                <Icon name="pencil" className="h-4 w-4 shrink-0" /> Edit program details
                              </summary>
                              <form action={updateProgramAction} className="grid gap-2 border-t border-[var(--app-border)] p-2 pt-3 sm:grid-cols-2">
                                <input type="hidden" name="programId" value={program.id} />
                                <label className="field-label sm:col-span-2">Title<input name="title" required defaultValue={program.title} className="field text-xs" /></label>
                                <label className="field-label">Visibility
                                  <select name="visibility" defaultValue={program.visibility} className="field text-xs">
                                    <option value="MEMBERS">Members</option>
                                    <option value="PUBLIC">Public</option>
                                  </select>
                                </label>
                                <label className="field-label">Venue<input name="venue" defaultValue={program.venue ?? ""} className="field text-xs" /></label>
                                <label className="field-label sm:col-span-2">Description<textarea name="description" rows={2} defaultValue={program.description ?? ""} className="field text-xs" /></label>
                                <label className="field-label">Starts at<input name="startsAt" type="datetime-local" required defaultValue={inputDate(program.startsAt)} className="field text-xs" /></label>
                                <label className="field-label">Ends at<input name="endsAt" type="datetime-local" defaultValue={program.endsAt ? inputDate(program.endsAt) : ""} className="field text-xs" /></label>
                                <label className="field-label">Capacity<input name="capacity" type="number" min={1} defaultValue={program.capacity ?? ""} className="field text-xs" /></label>
                                <label className="flex items-center gap-2 self-end pb-1 text-xs text-[var(--app-text-secondary)]"><input name="requiresRegistration" type="checkbox" defaultChecked={program.requiresRegistration} /> Requires registration</label>
                                <div className="sm:col-span-2"><PendingButton label="Save changes" pendingLabel="Saving…" className="btn-primary w-full" /></div>
                              </form>
                            </details>
                          ) : null}
                          {canDelete ? (
                            <form action={deleteProgramAction} data-row-menu-keep-open className="space-y-2 border-t border-[var(--app-border)] p-2">
                              <input type="hidden" name="programId" value={program.id} />
                              <label className="field-label text-xs">Deletion reason<input name="reason" required className="field mt-1 text-xs" /></label>
                              <ConfirmSubmit
                                label="Delete program"
                                pendingLabel="Deleting…"
                                confirmLabel="Delete permanently"
                                title="Delete this program permanently?"
                                description={`“${program.title}” will be removed with ${program._count.registrations} registration(s) and ${program._count.attendanceSessions} attendance session(s). Attachment cleanup runs in the background. This cannot be undone.`}
                                className="app-menu-item app-menu-danger w-full justify-start px-2 py-1.5 text-left text-xs font-semibold"
                                icon="trash"
                              />
                            </form>
                          ) : null}
                        </RowActionMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
