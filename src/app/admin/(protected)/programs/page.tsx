import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { approveProgramAction, cancelProgramAction, createProgramAction } from "@/app/admin/actions";

export default async function AdminPrograms({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have program management access.</p>;
  }
  const { created, updated, error } = await searchParams;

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
    prisma.campus.findMany({
      where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } },
      orderBy: { name: "asc" },
    }),
    prisma.unit.findMany({
      where: system
        ? { isActive: true }
        : { isActive: true, OR: [
            ...(unitIds.length ? [{ id: { in: unitIds } }] : []),
            ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ] },
      include: { campus: true },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: system
        ? { isActive: true }
        : { isActive: true, OR: [
            ...(familyIds.length ? [{ id: { in: familyIds } }] : []),
            ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ] },
      include: { identity: true, campus: true },
      orderBy: { identity: { level: "asc" } },
    }),
    prisma.dcgGroup.findMany({
      where: system ? { isActive: true } : { isActive: true, campusId: { in: campusIds.length ? campusIds : ["none"] } },
      include: { campus: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Programs</h1>
        <p className="mt-1 text-sm text-slate-600">Titles are free text. The Cardinal Programs list is reference material, not a required dropdown.</p>
      </div>
      {created ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Program created.</p> : null}
      {updated ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Program updated.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Action failed ({error}).</p> : null}

      {canCreate ? (
        <Card title="Create program">
          <form action={createProgramAction} className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm sm:col-span-2">
              Title
              <input name="title" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="block text-sm sm:col-span-2">
              Description
              <textarea name="description" rows={2} className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="block text-sm">
              Scope
              <select name="scope" required className="mt-1 w-full rounded-md border border-slate-300 p-2">
                <option value="CAMPUS">Campus</option>
                <option value="UNIT">Unit</option>
                <option value="FAMILY">Family</option>
                <option value="DCG">DCG</option>
              </select>
            </label>
            <label className="block text-sm">
              Visibility
              <select name="visibility" className="mt-1 w-full rounded-md border border-slate-300 p-2">
                <option value="MEMBERS">Members</option>
                <option value="PUBLIC">Public</option>
              </select>
            </label>
            <label className="block text-sm">
              Campus
              <select name="campusId" className="mt-1 w-full rounded-md border border-slate-300 p-2">
                <option value="">Not applicable</option>
                {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              Unit
              <select name="unitId" className="mt-1 w-full rounded-md border border-slate-300 p-2">
                <option value="">Not applicable</option>
                {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.campus.key})</option>)}
              </select>
            </label>
            <label className="block text-sm">
              Family
              <select name="familyId" className="mt-1 w-full rounded-md border border-slate-300 p-2">
                <option value="">Not applicable</option>
                {families.map((family) => <option key={family.id} value={family.id}>{family.identity.name} ({family.campus.key})</option>)}
              </select>
            </label>
            <label className="block text-sm">
              DCG group (GK only)
              <select name="dcgGroupId" className="mt-1 w-full rounded-md border border-slate-300 p-2">
                <option value="">Not applicable</option>
                {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
              </select>
            </label>
            <label className="block text-sm">
              Starts at
              <input name="startsAt" type="datetime-local" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="block text-sm">
              Ends at (optional)
              <input name="endsAt" type="datetime-local" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="block text-sm">
              Venue
              <input name="venue" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="block text-sm">
              Capacity (optional)
              <input name="capacity" type="number" min={1} className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input name="requiresRegistration" type="checkbox" /> Requires registration
            </label>
            <div className="sm:col-span-2">
              <button className="rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm text-white">Create program</button>
            </div>
          </form>
        </Card>
      ) : null}

      <Card title="Programs in your scope">
        {programs.length === 0 ? <EmptyState message="No programs in your scope." /> : (
          <ul className="space-y-2 text-sm">
            {programs.map((program) => (
              <li key={program.id} className="rounded-md border border-slate-100 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{program.title}</p>
                    <p className="text-xs text-slate-500">
                      {program.scope.toLowerCase()} · {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus"} ·{" "}
                      {program.startsAt.toISOString().slice(0, 16).replace("T", " ")} · {program.status.toLowerCase()}
                    </p>
                    <p className="text-xs text-slate-400">{program._count.registrations} registrations · {program._count.attendanceSessions} sessions</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {can(actor, "programs:approve", { campusId: program.campusId ?? undefined }) && program.status === "SCHEDULED" ? (
                      <form action={approveProgramAction}>
                        <input type="hidden" name="programId" value={program.id} />
                        <input type="hidden" name="approve" value="true" />
                        <button className="text-xs text-green-700 hover:underline">Approve</button>
                      </form>
                    ) : null}
                    <form action={cancelProgramAction}>
                      <input type="hidden" name="programId" value={program.id} />
                      <input type="hidden" name="status" value="CANCELLED" />
                      <button className="text-xs text-red-600 hover:underline">Cancel</button>
                    </form>
                    <a className="text-xs text-[var(--nifes-blue)] hover:underline" href={`/admin/attendance?program=${program.id}`}>Attendance</a>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
