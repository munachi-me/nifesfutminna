import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { can, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listCampusCouncil } from "@/modules/leadership/leadership.service";
import { assignPositionAction, reconcileFybAction, removePositionAction } from "@/app/admin/actions";

export default async function LeadershipPage({
  searchParams,
}: {
  searchParams: Promise<{ assigned?: string; updated?: string; reconciled?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["leadership:manage"]) && !can(actor, "system:manage", {})) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have leadership management access.</p>;
  }
  const { assigned, updated, reconciled, error } = await searchParams;

  const campuses = await prisma.campus.findMany({ orderBy: { name: "asc" } });
  const visibleCampuses = campuses.filter(
    (campus) => can(actor, "leadership:manage", { campusId: campus.id }) || can(actor, "system:manage"),
  );
  const councils = await Promise.all(
    visibleCampuses.map(async (campus) => ({
      campus,
      positions: await listCampusCouncil(campus.id),
      members: await prisma.user.findMany({
        where: { campusId: campus.id, status: "ACTIVE" },
        select: { id: true, name: true, gender: true, academicLevel: true },
        orderBy: { name: "asc" },
        take: 500,
      }),
    })),
  );
  const fybTags = await prisma.userTag.findMany({
    where: {
      tag: { key: "FYB_CORD" },
      effectiveUntil: null,
      ...(can(actor, "system:manage", {}) ? {} : { campusId: { in: visibleCampuses.map((campus) => campus.id) } }),
    },
    include: { user: { select: { name: true } }, family: { include: { identity: true, campus: true } } },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Main House Executive Council</h1>
        <p className="mt-1 text-sm text-slate-600">
          Positions are configurable per campus. Designations are identification; only the approved role permissions grant access.
        </p>
      </div>
      {assigned ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Position assigned.</p> : null}
      {updated ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Position updated.</p> : null}
      {reconciled ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">FYB Cord designations reconciled.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Action failed ({error}).</p> : null}

      <Card title="FYB Cord reconciliation">
        <p className="text-sm text-slate-600">
          Every active 500L Family Head holds the FYB Cord on the same person and family-head record. Run this after family
          head changes or cohort progression.
        </p>
        <form action={reconcileFybAction} className="mt-2">
          <button className="rounded-md border border-slate-300 px-3 py-1.5 text-sm">Reconcile now</button>
        </form>
        <ul className="mt-3 list-disc pl-5 text-sm">
          {fybTags.map((tag) => (
            <li key={tag.id}>{tag.user.name} — {tag.family?.identity.name ?? "unknown family"} ({tag.family?.campus.key ?? ""})</li>
          ))}
          {fybTags.length === 0 ? <li className="text-slate-500">No FYB Cord designations yet.</li> : null}
        </ul>
      </Card>

      {councils.length === 0 ? <EmptyState message="You do not have leadership management access for any campus." /> : councils.map(({ campus, positions, members }) => (
        <Card key={campus.id} title={`${campus.name} campus council`}>
          <div className="space-y-3">
            {positions.map((position) => (
              <div key={position.id} className="rounded-md border border-slate-100 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium">{position.title}</p>
                    <p className="text-xs text-slate-500">{position.assignments.map((a) => a.user.name).join(", ") || "Vacant"}</p>
                  </div>
                  {position.assignments.length > 0 ? (
                    <form action={removePositionAction}>
                      <input type="hidden" name="campusId" value={campus.id} />
                      <input type="hidden" name="positionKey" value={position.key} />
                      <input type="hidden" name="returnTo" value="/admin/leadership" />
                      <button className="text-xs text-red-600 hover:underline">End appointment</button>
                    </form>
                  ) : null}
                </div>
                {position.key === "PRESIDENT"
                  ? position.assignments.map((assignment) => (
                      <p key={assignment.id} className="mt-2 rounded-md bg-slate-50 px-2.5 py-2 text-xs text-slate-600">
                        Public contact: {assignment.user.name} · {assignment.user.phone ? "phone on file" : "no phone on file"}
                      </p>
                    ))
                  : null}
                <form action={assignPositionAction} className="mt-2 flex flex-wrap items-end gap-2">
                  <input type="hidden" name="campusId" value={campus.id} />
                  <input type="hidden" name="positionKey" value={position.key} />
                  <input type="hidden" name="returnTo" value="/admin/leadership" />
                  <select name="userId" required className="rounded-md border border-slate-300 p-1.5 text-xs">
                    <option value="">Select member</option>
                    {members
                      .filter((member) =>
                        position.key === "BROTHERS_CORD" ? member.gender === "MALE" : position.key === "SISTERS_WELFARE_CORD" ? member.gender === "FEMALE" : true,
                      )
                      .map((member) => <option key={member.id} value={member.id}>{member.name}</option>)}
                  </select>
                  <button className="rounded-md bg-[var(--nifes-blue)] px-3 py-1.5 text-xs text-white">Assign</button>
                </form>
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}
