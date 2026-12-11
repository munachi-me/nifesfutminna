import Link from "next/link";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { approveProgramAction, cancelProgramAction, createProgramAction, deleteProgramAction } from "@/app/admin/actions";
import { ProgramComposer } from "@/components/content/ProgramComposer";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { formatDateTimeWAT } from "@/lib/datetime";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { RowActionGroupLabel, RowActionLink, RowActionMenu, RowActionNote, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { ProgramImage } from "@/components/media/ProgramImage";
import { programImageId } from "@/components/programs/ProgramCard";
import { BulkActionBar } from "@/components/app/BulkActionBar";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";
import { bulkProgramAction } from "@/app/admin/actions";
import { normalizeCampusKey } from "@/lib/db/campus-constants";

const PROGRAM_STATUSES = ["SCHEDULED", "ONGOING", "COMPLETED", "CANCELLED"] as const;

export default async function AdminPrograms({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; deleted?: string; q?: string; status?: string; bulk?: string; bulkFailed?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])) {
    return <Notice tone="error">You do not have program management access.</Notice>;
  }
  const { campus: campusKey, error, deleted, q, status: rawStatus, bulk, bulkFailed } = await searchParams;
  const search = q?.trim() ?? "";
  const status = (PROGRAM_STATUSES as readonly string[]).includes(rawStatus ?? "") ? (rawStatus as (typeof PROGRAM_STATUSES)[number]) : "";

  const system = can(actor, "programs:manage", {});
  const canDelete = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, ["programs:manage"]);
  const unitIds = unitIdsFor(actor, ["programs:manage"]);
  const familyIds = familyIdsFor(actor, ["programs:manage"]);
  const canCreate = hasPermissionAssignment(actor, ["programs:manage"]);
  const canApprove = hasPermissionAssignment(actor, ["programs:approve"]);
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
        description="Cardinal Programs are reference names, not a required list."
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
      {error ? (
        <Notice tone="error">
          {error === "HAS_ATTENDANCE_HISTORY"
            ? "This program has attendance history and cannot be permanently deleted. Cancel the program to retain those records."
            : error === "DELETE_FAILED"
              ? "The program could not be deleted. No records were removed. Try again, or cancel the program instead."
              : error === "FORBIDDEN"
                ? "You do not have permission to perform that program change."
                : error === "NOT_FOUND"
                  ? "That program no longer exists."
                  : "That program change could not be saved. Please try again."}
        </Notice>
      ) : null}
      {deleted ? <Notice tone="success">Program deleted with its dependent registrations. Attachment cleanup runs in the background.</Notice> : null}
      {bulk !== undefined ? (
        <Notice tone={Number(bulkFailed) > 0 ? "warning" : "success"}>
          {bulk} program{bulk === "1" ? "" : "s"} updated{Number(bulkFailed) > 0 ? `; ${bulkFailed} could not be changed because of permissions or record state.` : "."}
        </Notice>
      ) : null}

      <BulkActionBar
        formId="programs-bulk-form"
        selectedName="programId"
        action={bulkProgramAction}
        noun="programs"
        returnTo={`${base}/programs${selectedCampus ? `?campus=${selectedCampus.key.toLowerCase()}` : ""}`}
        actions={[
          ...(canApprove ? [{ label: "Approve", value: "approve", icon: "check" as const }] : []),
          ...(hasPermissionAssignment(actor, ["programs:manage"]) ? [{ label: "Cancel", value: "cancel", confirmTitle: "Cancel selected programs?", confirmDescription: "Selected programs will be marked cancelled. Registrations and attendance history are retained." }] : []),
        ]}
      />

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

      <Card title="Programs in this campus context">
        <form action={`${base}/programs`} className="app-toolbar" role="search">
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
          {search || status ? <Link href={`${base}/programs`} className="btn-ghost text-xs">Clear</Link> : null}
        </form>
        {programs.length === 0 ? <EmptyState message="No programs in this campus context." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[1120px]">
              <thead>
                <tr><th className="w-8"><SelectAllCheckbox name="programId" label="Select all programs on this page" /></th><th>Program</th><th>Scope</th><th>Campus</th><th>Starts</th><th>Status</th><th>Activity</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {programs.map((program) => {
                  const campusKey = program.campus?.key ?? program.unit?.campus.key ?? program.family?.campus.key ?? program.dcgGroup?.campus.key ?? "Both";
                  const selectionKey = normalizeCampusKey(campusKey);
                  const target = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? "Campus-wide";
                  const imageId = programImageId(program.files);
                  return (
                    <ClickableTableRow key={program.id} href={`${base}/programs/${program.id}`}>
                      <td className="w-8">
                        {selectionKey ? (
                          <input
                            type="checkbox"
                            form="programs-bulk-form"
                            name="programId"
                            value={`${selectionKey}:${program.id}`}
                            aria-label={`Select ${program.title}`}
                            className="h-4 w-4"
                          />
                        ) : null}
                      </td>

                      <td className="max-w-[20rem]">
                        <div className="flex items-center gap-3">
                          <span className="relative h-10 w-14 shrink-0 overflow-hidden rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)]">
                            <ProgramImage title={program.title} src={imageId ? `/api/files/${imageId}` : null} sizes="56px" />
                          </span>
                          <Link href={`${base}/programs/${program.id}`} className="block truncate font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]" title={program.title}>{program.title}</Link>
                        </div>
                      </td>
                      <td className="max-w-[15rem]">
                        <span className="block truncate" title={`${program.scope.toLowerCase()} · ${target}`}>{program.scope.toLowerCase()} · {target}</span>
                      </td>
                      <td>{campusKey}</td>
                      <td className="whitespace-nowrap text-[var(--app-text-muted)]">{formatDateTimeWAT(program.startsAt)}</td>
                      <td><StatusBadge status={program.status} /></td>
                      <td className="whitespace-nowrap text-[var(--app-text-muted)]">{program._count.registrations} regs · {program._count.attendanceSessions} sessions</td>
                    <td className="app-action-cell">
                        <RowActionMenu label={`Actions for ${program.title}`}>
                          <RowActionGroupLabel>View</RowActionGroupLabel>
                          <RowActionLink href={`${base}/programs/${program.id}`} icon="eye">Open program</RowActionLink>
                          <RowActionLink href={`${base}/attendance?program=${program.id}`} icon="attendance">Attendance</RowActionLink>
                          <RowActionSeparator />
                          <RowActionGroupLabel>Manage</RowActionGroupLabel>
                          {can(actor, "programs:approve", { campusId: program.campusId ?? undefined }) && program.status === "SCHEDULED" ? (
                            <form action={approveProgramAction}>
                              <input type="hidden" name="programId" value={program.id} />
                              {selectionKey ? <input type="hidden" name="campusKey" value={selectionKey} /> : null}
                              <input type="hidden" name="approve" value="true" />
                              <PendingButton label="Approve program" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                <Icon name="check" className="h-4 w-4" /> Approve program
                              </PendingButton>
                            </form>
                          ) : null}
                          {hasPermissionAssignment(actor, ["programs:manage"]) ? (
                            <RowActionLink href={`${base}/programs/${program.id}?edit=1#edit-program`} icon="pencil">Edit program details</RowActionLink>
                          ) : null}
                          {program.status !== "CANCELLED" ? (
                            <form action={cancelProgramAction} data-row-menu-keep-open>
                              <input type="hidden" name="programId" value={program.id} />
                              {selectionKey ? <input type="hidden" name="campusKey" value={selectionKey} /> : null}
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
                              <RowActionNote>
                                Permanent deletion is unavailable because this program has attendance history. Cancel it to keep those records.
                              </RowActionNote>
                            ) : (
                              <form action={deleteProgramAction} data-row-menu-keep-open>
                                <input type="hidden" name="programId" value={program.id} />
                                {selectionKey ? <input type="hidden" name="campusKey" value={selectionKey} /> : null}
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
                      </td>
                    </ClickableTableRow>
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
