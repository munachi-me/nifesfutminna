import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { EmptyState, PageHeader } from "@/components/ui";
import { can, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listCampusCouncil } from "@/modules/leadership/leadership.service";
import { assignPositionAction, reconcileFybAction, removePositionAction } from "@/app/admin/actions";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { RowActionMenu } from "@/components/RowActionMenu";

export default async function LeadershipPage({
  searchParams,
}: {
  searchParams: Promise<{ assigned?: string; updated?: string; reconciled?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["leadership:manage"]) && !can(actor, "system:manage", {})) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have leadership management access.</p>;
  }
  const { error } = await searchParams;

  const campuses = await prisma.campus.findMany({ orderBy: { name: "asc" } });
  const visibleCampuses = campuses.filter((campus) => can(actor, "leadership:manage", { campusId: campus.id }) || can(actor, "system:manage"));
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
    where: { tag: { key: "FYB_CORD" }, effectiveUntil: null, ...(can(actor, "system:manage", {}) ? {} : { campusId: { in: visibleCampuses.map((campus) => campus.id) } }) },
    include: { user: { select: { name: true } }, family: { include: { identity: true, campus: true } } },
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Governance"
        title="Main House Executive Council"
        description="Positions are configurable per campus. Designations are identification; only the approved role permissions grant access."
        actions={<ExportLinks type="leadership" />}
      />
      {error ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">Action failed ({error}).</p> : null}

      <div className="app-panel flex flex-wrap items-center justify-between gap-3 p-3">
        <div>
          <p className="text-sm font-semibold text-[var(--app-text)]">FYB Cord reconciliation</p>
          <p className="text-xs text-[var(--app-text-muted)]">Every active 500L Forum Head holds the FYB Cord on the same person and forum-head record.</p>
          <p className="mt-1 text-xs text-[var(--app-text-subtle)]">{fybTags.length ? fybTags.map((tag) => `${tag.user.name} — ${tag.family?.identity.name ?? "unknown forum"}`).join(" · ") : "No FYB Cord designations yet."}</p>
        </div>
        <form action={reconcileFybAction}><button className="btn-secondary px-3 py-1.5 text-xs">Reconcile now</button></form>
      </div>

      {councils.length === 0 ? <EmptyState message="You do not have leadership management access for any campus." /> : councils.map(({ campus, positions, members }) => (
        <section key={campus.id} className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--app-text)]">{campus.name} campus council</h2>
          <div className="app-panel overflow-hidden">
            <div className="app-table-wrap">
              <table className="app-table min-w-[900px]">
                <thead><tr><th>Person</th><th>Position</th><th>Campus</th><th>Level</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                <tbody>
                  {positions.map((position) => {
                    const eligible = members.filter((member) => position.key === "BROTHERS_CORD" ? member.gender === "MALE" : position.key === "SISTERS_WELFARE_CORD" ? member.gender === "FEMALE" : true);
                    if (position.assignments.length === 0) {
                      return (
                        <tr key={position.id}>
                          <td className="text-[var(--app-text-muted)]">Vacant</td>
                          <td className="font-semibold text-[var(--app-text)]">{position.title}</td>
                          <td>{campus.key}</td>
                          <td>—</td>
                          <td><span className="text-xs text-[var(--app-text-subtle)]">Unassigned</span></td>
                          <td className="text-right">
                            <RowActionMenu label={`Assign ${position.title}`}>
                              <form action={assignPositionAction} className="space-y-2 p-2">
                                <input type="hidden" name="campusId" value={campus.id} />
                                <input type="hidden" name="positionKey" value={position.key} />
                                <input type="hidden" name="returnTo" value="/admin/leadership" />
                                <select name="userId" required className="field text-xs">
                                  <option value="">Select member</option>
                                  {eligible.map((member) => <option key={member.id} value={member.id}>{member.name}{member.academicLevel ? ` (${member.academicLevel}L)` : ""}</option>)}
                                </select>
                                <button className="btn-primary w-full px-2 py-1.5 text-xs">Assign</button>
                              </form>
                            </RowActionMenu>
                          </td>
                        </tr>
                      );
                    }
                    return position.assignments.map((assignment) => (
                      <tr key={assignment.id}>
                        <td className="font-semibold text-[var(--app-text)]">{assignment.user.name}</td>
                        <td>{position.title}</td>
                        <td>{campus.key}</td>
                        <td>{assignment.user.academicLevel ? `${assignment.user.academicLevel}L` : "—"}</td>
                        <td><span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span></td>
                        <td className="text-right">
                          <RowActionMenu label={`Actions for ${position.title}`}>
                            <form action={removePositionAction} className="space-y-2 p-2">
                              <input type="hidden" name="campusId" value={campus.id} />
                              <input type="hidden" name="positionKey" value={position.key} />
                              <input type="hidden" name="returnTo" value="/admin/leadership" />
                              <input name="reason" required placeholder="Reason for ending appointment" className="field text-xs" />
                              <button className="w-full rounded-md border border-red-200 px-2 py-1.5 text-xs font-semibold text-red-700">End appointment</button>
                            </form>
                          </RowActionMenu>
                        </td>
                      </tr>
                    ));
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      ))}
    </div>
  );
}
