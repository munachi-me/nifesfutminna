import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { approveProgramAction, cancelProgramAction, createProgramAction, updateProgramAction } from "@/app/admin/actions";

function inputDate(date: Date): string {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default async function AdminPrograms({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])) {
    return <Notice tone="error">You do not have program management access.</Notice>;
  }
  const { error } = await searchParams;

  const system = can(actor, "programs:manage", {});
  const campusIds = campusIdsFor(actor, ["programs:manage"]);
  const unitIds = unitIdsFor(actor, ["programs:manage"]);
  const familyIds = familyIdsFor(actor, ["programs:manage"]);
  const canCreate = hasPermissionAssignment(actor, ["programs:manage"]);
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
      where: scopeFilter,
      include: { unit: true, family: { include: { identity: true } }, dcgGroup: true, _count: { select: { registrations: true, attendanceSessions: true } } },
      orderBy: { startsAt: "desc" },
      take: 100,
    }),
    prisma.campus.findMany({ where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } }, orderBy: { name: "asc" } }),
    prisma.unit.findMany({
      where: system ? { isActive: true } : { isActive: true, OR: [...(unitIds.length ? [{ id: { in: unitIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] },
      include: { campus: true },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: system ? { isActive: true } : { isActive: true, OR: [...(familyIds.length ? [{ id: { in: familyIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] },
      include: { identity: true, campus: true },
      orderBy: { identity: { level: "asc" } },
    }),
    prisma.dcgGroup.findMany({ where: system ? { isActive: true } : { isActive: true, campusId: { in: campusIds.length ? campusIds : ["none"] } }, include: { campus: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Programs"
        description="Titles are free text. The Cardinal Programs list is reference material, not a required dropdown. Every create and update is scope-checked on the server."
        actions={<span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{programs.length} in scope</span>}
      />
      {error ? <Notice tone="error">That program change could not be saved ({error}).</Notice> : null}

      {canCreate ? (
        <Card title="Create program" description="Programs can be campus, unit, family or DCG scoped.">
          <form action={createProgramAction} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <label className="field-label sm:col-span-2">
              Title
              <input name="title" required className="field" />
            </label>
            <label className="field-label">
              Visibility
              <select name="visibility" className="field">
                <option value="MEMBERS">Members</option>
                <option value="PUBLIC">Public</option>
              </select>
            </label>
            <label className="field-label sm:col-span-2 xl:col-span-3">
              Description
              <textarea name="description" rows={2} className="field" />
            </label>
            <label className="field-label">
              Scope
              <select name="scope" required className="field">
                <option value="CAMPUS">Campus</option>
                <option value="UNIT">Unit</option>
                <option value="FAMILY">Family</option>
                <option value="DCG">DCG</option>
              </select>
            </label>
            <label className="field-label">
              Campus
              <select name="campusId" className="field">
                <option value="">Not applicable</option>
                {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
              </select>
            </label>
            <label className="field-label">
              Unit
              <select name="unitId" className="field">
                <option value="">Not applicable</option>
                {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.campus.key})</option>)}
              </select>
            </label>
            <label className="field-label">
              Family
              <select name="familyId" className="field">
                <option value="">Not applicable</option>
                {families.map((family) => <option key={family.id} value={family.id}>{family.identity.name} ({family.campus.key})</option>)}
              </select>
            </label>
            <label className="field-label">
              DCG group (GK only)
              <select name="dcgGroupId" className="field">
                <option value="">Not applicable</option>
                {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
              </select>
            </label>
            <label className="field-label">
              Starts at
              <input name="startsAt" type="datetime-local" required className="field" />
            </label>
            <label className="field-label">
              Ends at (optional)
              <input name="endsAt" type="datetime-local" className="field" />
            </label>
            <label className="field-label">
              Venue
              <input name="venue" className="field" />
            </label>
            <label className="field-label">
              Capacity (optional)
              <input name="capacity" type="number" min={1} className="field" />
            </label>
            <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
              <input name="requiresRegistration" type="checkbox" /> Requires registration
            </label>
            <div className="flex items-end">
              <PendingButton label="Create program" pendingLabel="Creating…" className="btn-primary w-full" />
            </div>
          </form>
        </Card>
      ) : null}

      <Card title="Programs in your scope" description="Edit details without changing the program's organizational scope.">
        {programs.length === 0 ? <EmptyState message="No programs in your scope." /> : (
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
                      {program.scope.toLowerCase()} · {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus"} ·{" "}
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
                        confirmLabel="Cancel program"
                        title="Cancel this program?"
                        description={`“${program.title}” will be marked cancelled. Existing registrations and attendance history are retained.`}
                        className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                      />
                    </form>
                    <a className="text-xs font-semibold text-[var(--app-link)] hover:underline" href={`/admin/attendance?program=${program.id}`}>Attendance</a>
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
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
