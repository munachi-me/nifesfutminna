import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { can, canAny } from "@/lib/rbac/authorize";

export default async function AdminOverview() {
  const actor = await getCurrentActor();
  if (!actor) return null;

  const campusIds = [...new Set(actor.assignments.filter((a) => a.scopeType === "CAMPUS" && a.campusId).map((a) => a.campusId as string))];
  const unitIds = [...new Set(actor.assignments.filter((a) => a.scopeType === "UNIT" && a.unitId).map((a) => a.unitId as string))];
  const familyIds = [...new Set(actor.assignments.filter((a) => a.scopeType === "FAMILY" && a.familyId).map((a) => a.familyId as string))];
  const systemAdmin = can(actor, "system:manage");

  const campuses = await prisma.campus.findMany({
    where: systemAdmin ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } },
    include: {
      _count: { select: { members: true, units: true, campusFamilies: true } },
    },
    orderBy: { name: "asc" },
  });

  const [unitApplications, familyApplications, serviceRequests, alerts] = await Promise.all([
    prisma.unitMembershipApplication.count({
      where: {
        status: "PENDING",
        unit: { OR: [{ id: { in: unitIds.length ? unitIds : ["none"] } }, { campusId: { in: campusIds.length ? campusIds : ["none"] } }] },
      },
    }),
    prisma.familyMembershipApplication.count({
      where: {
        status: "PENDING",
        family: { OR: [{ id: { in: familyIds.length ? familyIds : ["none"] } }, { campusId: { in: campusIds.length ? campusIds : ["none"] } }] },
      },
    }),
    canAny(actor, ["services:review", "services:manage"])
      ? prisma.serviceRequest.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } })
      : Promise.resolve(0),
    prisma.adminAlert.count({ where: { acknowledgedAt: null } }),
  ]);

  const scopedUnits = await prisma.unit.findMany({
    where: { id: { in: unitIds.length ? unitIds : ["none"] } },
    include: { campus: true, _count: { select: { applications: true, memberships: true } } },
  });
  const scopedFamilies = await prisma.campusFamily.findMany({
    where: { id: { in: familyIds.length ? familyIds : ["none"] } },
    include: { campus: true, identity: true, _count: { select: { applications: true, memberships: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Administration overview</h1>
        <p className="mt-1 text-sm text-slate-600">
          Access is limited to your active designations and campus scope. Tags do not grant access on their own.
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Pending unit applications"><p className="text-2xl font-bold">{unitApplications}</p></Card>
        <Card title="Pending family applications"><p className="text-2xl font-bold">{familyApplications}</p></Card>
        <Card title="Open service requests"><p className="text-2xl font-bold">{serviceRequests}</p></Card>
        <Card title="Unresolved alerts"><p className="text-2xl font-bold">{alerts}</p></Card>
      </div>

      <Card title="Your administrative scopes">
        {actor.assignments.length === 0 ? <EmptyState message="No administrative assignments." /> : (
          <ul className="space-y-2 text-sm">
            {actor.assignments.map((assignment, index) => (
              <li key={`${assignment.roleId}-${index}`} className="rounded-md border border-slate-100 p-2">
                <p className="font-medium">{assignment.roleKey.replaceAll("_", " ").toLowerCase()}</p>
                <p className="text-xs text-slate-500">
                  {assignment.scopeType.toLowerCase()} scope
                  {assignment.campusId ? ` · campus ${campusIds.includes(assignment.campusId) ? assignment.campusId.slice(0, 6) : assignment.campusId.slice(0, 6)}` : ""}
                  {assignment.genderScope ? ` · ${assignment.genderScope.toLowerCase()} only` : ""}
                </p>
                <p className="mt-1 text-xs text-slate-400">{assignment.permissions.length} permissions</p>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {campuses.length > 0 ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {campuses.map((campus) => (
            <Card key={campus.id} title={`${campus.name} campus`}>
              <p className="text-sm text-slate-600">
                {campus._count.members} members · {campus._count.units} units · {campus._count.campusFamilies} families
              </p>
              <a className="mt-2 inline-block text-sm text-[var(--nifes-blue)] hover:underline" href={`/admin/campus/${campus.key.toLowerCase()}`}>
                Open campus administration →
              </a>
            </Card>
          ))}
        </div>
      ) : null}

      {scopedUnits.length > 0 ? (
        <Card title="Units you administer">
          <ul className="divide-y divide-slate-100 text-sm">
            {scopedUnits.map((unit) => (
              <li key={unit.id} className="flex flex-wrap justify-between gap-2 py-2">
                <a className="text-[var(--nifes-blue)] hover:underline" href={`/admin/units/${unit.id}`}>{unit.name}</a>
                <span className="text-xs text-slate-500">{unit._count.memberships} members · {unit._count.applications} applications</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {scopedFamilies.length > 0 ? (
        <Card title="Families you administer">
          <ul className="divide-y divide-slate-100 text-sm">
            {scopedFamilies.map((family) => (
              <li key={family.id} className="flex flex-wrap justify-between gap-2 py-2">
                <a className="text-[var(--nifes-blue)] hover:underline" href={`/admin/families/${family.id}`}>{family.identity.name} ({family.campus.key})</a>
                <span className="text-xs text-slate-500">{family._count.memberships} members · {family._count.applications} applications</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {systemAdmin ? (
        <Card title="System administration">
          <p className="text-sm text-slate-600">Super Administrator capabilities are available from the System page.</p>
          <a className="mt-2 inline-block text-sm text-[var(--nifes-blue)] hover:underline" href="/admin/system">Open system administration →</a>
        </Card>
      ) : null}
    </div>
  );
}
