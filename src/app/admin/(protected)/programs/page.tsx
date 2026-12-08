import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { approveProgramAction, cancelProgramAction, createProgramAction, deleteProgramAction, updateProgramAction } from "@/app/admin/actions";
import { ProgramComposer } from "@/components/content/ProgramComposer";
import { ExportLinks } from "@/components/reports/ExportLinks";
import Link from "next/link";
import { formatDateTimeInput } from "@/lib/datetime";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";

function inputDate(date: Date): string {
  return formatDateTimeInput(date);
}

export default async function AdminPrograms({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; deleted?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])) {
    return <Notice tone="error">You do not have program management access.</Notice>;
  }
  const { campus: campusKey, error, deleted } = await searchParams;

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
        ],
      },
      include: {
        campus: { select: { key: true, name: true } },
        unit: { include: { campus: { select: { key: true, name: true } } } },
        family: { include: { identity: true, campus: { select: { key: true, name: true } } } },
        dcgGroup: { include: { campus: { select: { key: true, name: true } } } },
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

      <Card title="Programs in this campus context" description="Edit details without changing the program's organizational scope.">
        {programs.length === 0 ? <EmptyState message="No programs in this campus context." /> : (
          <ul className="space-y-3">
            {programs.map((program) => (
              <li key={program.id} className="rounded-xl border border-[var(--app-border)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[var(--app-text)]">{program.title}</p>
                      <StatusBadge status={program.status} />
                    </div>
                    <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                      {program.campus?.key ?? program.unit?.campus.key ?? program.family?.campus.key ?? program.dcgGroup?.campus.key ?? "Both campuses"} ·{" "}
                      {program.scope.toLowerCase()} · {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus-wide"} ·{" "}
                      {program.startsAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })} · {program.venue ?? "Venue not set"}
                    </p>
                    <p className="mt-1 text-xs text-[var(--app-text-subtle)]">{program._count.registrations} registrations · {program._count.attendanceSessions} attendance sessions</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {can(actor, "programs:approve", { campusId: program.campusId ?? undefined }) && program.status === "SCHEDULED" ? (
                      <form action={approveProgramAction}>
                        <input type="hidden" name="programId" value={program.id} />
                        <input type="hidden" name="approve" value="true" />
                        <PendingButton label="Approve" pendingLabel="Saving…" variant="secondary" />
                      </form>
                    ) : null}
                    <form action={cancelProgramAction}>
                      <input type="hidden" name="programId" value={program.id} />
                      <input type="hidden" name="status" value="CANCELLED" />
                      <ConfirmSubmit
                        label="Cancel"
                        pendingLabel="Cancelling…"
                        confirmLabel="Cancel program"
                        title="Cancel this program?"
                        description={`“${program.title}” will be marked cancelled. Existing registrations and attendance history are retained.`}
                        className="btn-danger-soft px-2.5 py-1.5 text-xs"
                      />
                    </form>
                    <Link className="text-xs font-semibold text-[var(--app-link)] hover:underline" href={`${base}/programs/${program.id}`}>Open program</Link>
                    <Link className="text-xs font-semibold text-[var(--app-link)] hover:underline" href={`${base}/attendance?program=${program.id}`}>Attendance</Link>
                  </div>
                </div>

                {hasPermissionAssignment(actor, ["programs:manage"]) ? (
                  <details className="mt-3 border-t border-[var(--app-border)] pt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-[var(--app-link)]">Edit program details</summary>
                    <form action={updateProgramAction} className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                      <input type="hidden" name="programId" value={program.id} />
                      <label className="field-label sm:col-span-2">
                        Title
                        <input name="title" required defaultValue={program.title} className="field" />
                      </label>
                      <label className="field-label">
                        Visibility
                        <select name="visibility" defaultValue={program.visibility} className="field">
                          <option value="MEMBERS">Members</option>
                          <option value="PUBLIC">Public</option>
                        </select>
                      </label>
                      <label className="field-label sm:col-span-2 xl:col-span-3">
                        Description
                        <textarea name="description" rows={2} defaultValue={program.description ?? ""} className="field" />
                      </label>
                      <label className="field-label">
                        Starts at
                        <input name="startsAt" type="datetime-local" required defaultValue={inputDate(program.startsAt)} className="field" />
                      </label>
                      <label className="field-label">
                        Ends at
                        <input name="endsAt" type="datetime-local" defaultValue={program.endsAt ? inputDate(program.endsAt) : ""} className="field" />
                      </label>
                      <label className="field-label">
                        Venue
                        <input name="venue" defaultValue={program.venue ?? ""} className="field" />
                      </label>
                      <label className="field-label">
                        Capacity
                        <input name="capacity" type="number" min={1} defaultValue={program.capacity ?? ""} className="field" />
                      </label>
                      <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
                        <input name="requiresRegistration" type="checkbox" defaultChecked={program.requiresRegistration} /> Requires registration
                      </label>
                      <div className="flex items-end">
                        <PendingButton label="Save changes" pendingLabel="Saving…" className="btn-primary w-full" />
                      </div>
                    </form>
                  </details>
                ) : null}
                {canDelete ? (
                  <form action={deleteProgramAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-red-200 pt-3">
                    <input type="hidden" name="programId" value={program.id} />
                    <label className="field-label min-w-48 flex-1 text-xs">
                      Deletion reason
                      <input name="reason" required className="field mt-1 text-xs" />
                    </label>
                    <ConfirmSubmit
                      label="Delete program"
                      pendingLabel="Deleting…"
                      confirmLabel="Delete permanently"
                      title="Delete this program permanently?"
                      description={`“${program.title}” will be removed with ${program._count.registrations} registration(s) and ${program._count.attendanceSessions} attendance session(s). Attachment cleanup runs in the background. This cannot be undone.`}
                      className="btn-danger-soft px-3 py-2 text-xs"
                    />
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
