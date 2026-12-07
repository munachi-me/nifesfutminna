import { notFound } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { can } from "@/lib/rbac/authorize";
import { listCampusCouncil } from "@/modules/leadership/leadership.service";
import {
  assignFamilyHeadAction,
  assignPositionAction,
  assignUnitHeadAction,
  decideFamilyApplicationAction,
  decideUnitApplicationAction,
  removePositionAction,
} from "@/app/admin/actions";

export default async function CampusAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ campusKey: string }>;
  searchParams: Promise<{ assigned?: string; decided?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.isSuperAdmin ? "/super-admin" : "/admin";
  const { campusKey } = await params;
  const { assigned, decided, error } = await searchParams;
  const campus = await prisma.campus.findUnique({ where: { key: campusKey.toUpperCase() } });
  if (!campus) notFound();

  const hasCampusAccess =
    can(actor, "members:read", { campusId: campus.id }) ||
    can(actor, "leadership:manage", { campusId: campus.id }) ||
    can(actor, "system:manage");
  if (!hasCampusAccess) {
    return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have access to this campus administration.</p>;
  }

  const [council, units, families, members, unitApplications, familyApplications, dcgGroups] = await Promise.all([
    listCampusCouncil(campus.id),
    prisma.unit.findMany({
      where: { campusId: campus.id, isActive: true },
      include: {
        memberships: { where: { role: "HEAD", status: "ACTIVE" }, include: { user: { select: { name: true } } } },
        _count: { select: { memberships: true, applications: true } },
      },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: { campusId: campus.id, isActive: true },
      include: {
        identity: true,
        headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
        _count: { select: { memberships: true, applications: true } },
      },
      orderBy: { academicLevel: "asc" },
    }),
    prisma.user.findMany({
      where: { campusId: campus.id, status: { in: ["ACTIVE", "GRADUATED"] } },
      select: { id: true, name: true, gender: true, academicLevel: true },
      orderBy: { name: "asc" },
      take: 500,
    }),
    prisma.unitMembershipApplication.findMany({
      where: { status: "PENDING", unit: { campusId: campus.id } },
      include: { user: { select: { name: true } }, unit: true },
      orderBy: { createdAt: "asc" },
      take: 50,
    }),
    prisma.familyMembershipApplication.findMany({
      where: { status: "PENDING", family: { campusId: campus.id } },
      include: { user: { select: { name: true } }, family: { include: { identity: true } } },
      orderBy: { createdAt: "asc" },
      take: 50,
    }),
    campus.key === "GK" ? prisma.dcgGroup.findMany({ where: { campusId: campus.id }, orderBy: { name: "asc" } }) : Promise.resolve([]),
  ]);

  const canManageLeadership = can(actor, "leadership:manage", { campusId: campus.id });
  const canManageUnits = can(actor, "units:manage", { campusId: campus.id });
  const canManageFamilies = can(actor, "families:manage", { campusId: campus.id });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">{campus.name} campus administration</h1>
        <p className="mt-1 text-sm text-slate-600">Restricted records stay within this campus unless a system-level permission applies.</p>
      </div>
      {assigned ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Assignment updated.</p> : null}
      {decided ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Application decided.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Action failed ({error}).</p> : null}

      <Card title="Main House Executive Council">
        <div className="space-y-3">
          {council.map((position) => (
            <div key={position.id} className="rounded-md border border-slate-100 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{position.title}</p>
                  <p className="text-xs text-slate-500">
                    {position.assignments.map((a) => a.user.name).join(", ") || "Vacant"}
                  </p>
                </div>
                {canManageLeadership && position.assignments.length > 0 ? (
                  <form action={removePositionAction}>
                    <input type="hidden" name="campusId" value={campus.id} />
                    <input type="hidden" name="positionKey" value={position.key} />
                    <input type="hidden" name="returnTo" value={`/admin/campus/${campus.key.toLowerCase()}`} />
                    <button className="text-xs text-red-600 hover:underline">End appointment</button>
                  </form>
                ) : null}
              </div>
              {canManageLeadership ? (
                <form action={assignPositionAction} className="mt-2 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="campusId" value={campus.id} />
                  <input type="hidden" name="positionKey" value={position.key} />
                  <input type="hidden" name="returnTo" value={`/admin/campus/${campus.key.toLowerCase()}`} />
                  <select name="userId" required className="rounded-md border border-slate-300 p-1.5 text-xs">
                    <option value="">Select member</option>
                    {members
                      .filter((member) =>
                        position.key === "BROTHERS_CORD" ? member.gender === "MALE" : position.key === "SISTERS_WELFARE_CORD" ? member.gender === "FEMALE" : true,
                      )
                      .map((member) => (
                        <option key={member.id} value={member.id}>{member.name}{member.academicLevel ? ` (${member.academicLevel}L)` : ""}</option>
                      ))}
                  </select>
                  <button className="rounded-md bg-[var(--app-brand-solid)] px-3 py-1.5 text-xs text-white">Assign</button>
                </form>
              ) : null}
            </div>
          ))}
          {council.length === 0 ? <EmptyState message="No council positions configured." /> : null}
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Unit Heads also sit on the council; they are assigned on each unit page. The 500L Forum Head holds the FYB Cord designation on the forum page.
        </p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Units">
          <ul className="divide-y divide-slate-100 text-sm">
            {units.map((unit) => (
              <li key={unit.id} className="py-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <a className="text-[var(--app-link)] hover:underline" href={`${base}/units/${unit.id}`}>{unit.name}</a>
                  <span className="text-xs text-slate-500">{unit._count.memberships} members · {unit._count.applications} applications</span>
                </div>
                <p className="text-xs text-slate-500">Head: {unit.memberships[0]?.user.name ?? "Vacant"} · {unit.headDesignation}</p>
                {canManageUnits ? (
                  <form action={assignUnitHeadAction} className="mt-1 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="unitId" value={unit.id} />
                    <input type="hidden" name="returnTo" value={`/admin/campus/${campus.key.toLowerCase()}`} />
                    <select name="userId" required className="rounded-md border border-slate-300 p-1 text-xs">
                      <option value="">Set Unit Head</option>
                      {members.map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                    </select>
                    <button className="text-xs text-[var(--app-link)] hover:underline">Assign</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Forums">
          <ul className="divide-y divide-slate-100 text-sm">
            {families.map((family) => (
              <li key={family.id} className="py-2">
                <div className="flex flex-wrap justify-between gap-2">
                  <a className="text-[var(--app-link)] hover:underline" href={`${base}/families/${family.id}`}>
                    {family.identity.name} ({family.academicLevel}L)
                  </a>
                  <span className="text-xs text-slate-500">{family._count.memberships} members · {family._count.applications} applications</span>
                </div>
                <p className="text-xs text-slate-500">
                  Head: {family.headTerms[0]?.user.name ?? "Vacant"}
                  {family.academicLevel === "500" && family.headTerms[0] ? " · FYB Cord" : ""}
                </p>
                {canManageFamilies ? (
                  <form action={assignFamilyHeadAction} className="mt-1 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="familyId" value={family.id} />
                    <input type="hidden" name="returnTo" value={`/admin/campus/${campus.key.toLowerCase()}`} />
                    <select name="userId" required className="rounded-md border border-slate-300 p-1 text-xs">
                      <option value="">Set Forum Head</option>
                      {members.filter((member) => member.academicLevel === family.academicLevel).map((member) => (
                        <option key={member.id} value={member.id}>{member.name}</option>
                      ))}
                    </select>
                    <button className="text-xs text-[var(--app-link)] hover:underline">Assign</button>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Pending unit applications">
          {unitApplications.length === 0 ? <EmptyState message="No pending unit applications." /> : (
            <ul className="space-y-2 text-sm">
              {unitApplications.map((application) => (
                <li key={application.id} className="rounded-md border border-slate-100 p-2">
                  <p>{application.user.name} → {application.unit.name}</p>
                  {canManageUnits ? (
                    <div className="mt-1 flex gap-2">
                      <form action={decideUnitApplicationAction}>
                        <input type="hidden" name="applicationId" value={application.id} />
                        <input type="hidden" name="decision" value="APPROVED" />
                        <input type="hidden" name="returnTo" value={`/admin/campus/${campus.key.toLowerCase()}`} />
                        <button className="text-xs text-green-700 hover:underline">Approve</button>
                      </form>
                      <form action={decideUnitApplicationAction}>
                        <input type="hidden" name="applicationId" value={application.id} />
                        <input type="hidden" name="decision" value="REJECTED" />
                        <input type="hidden" name="returnTo" value={`/admin/campus/${campus.key.toLowerCase()}`} />
                        <button className="text-xs text-red-600 hover:underline">Reject</button>
                      </form>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Pending family applications">
          {familyApplications.length === 0 ? <EmptyState message="No pending family applications." /> : (
            <ul className="space-y-2 text-sm">
              {familyApplications.map((application) => (
                <li key={application.id} className="rounded-md border border-slate-100 p-2">
                  <p>{application.user.name} → {application.family.identity.name}</p>
                  {canManageFamilies ? (
                    <div className="mt-1 flex gap-2">
                      <form action={decideFamilyApplicationAction}>
                        <input type="hidden" name="applicationId" value={application.id} />
                        <input type="hidden" name="decision" value="APPROVED" />
                        <input type="hidden" name="returnTo" value={`/admin/campus/${campus.key.toLowerCase()}`} />
                        <button className="text-xs text-green-700 hover:underline">Approve</button>
                      </form>
                      <form action={decideFamilyApplicationAction}>
                        <input type="hidden" name="applicationId" value={application.id} />
                        <input type="hidden" name="decision" value="REJECTED" />
                        <input type="hidden" name="returnTo" value={`/admin/campus/${campus.key.toLowerCase()}`} />
                        <button className="text-xs text-red-600 hover:underline">Reject</button>
                      </form>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {campus.key === "GK" ? (
        <Card title="DCG cells">
          <ul className="list-disc pl-5 text-sm">
            {dcgGroups.map((group) => <li key={group.id}>{group.name}{group.location ? ` — ${group.location}` : ""}</li>)}
          </ul>
          <a href={`${base}/dcg`} className="mt-2 inline-block text-sm text-[var(--app-link)] hover:underline">Manage DCG →</a>
        </Card>
      ) : null}
    </div>
  );
}
