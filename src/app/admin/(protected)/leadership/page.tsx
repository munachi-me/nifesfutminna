import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listCampusCouncil } from "@/modules/leadership/leadership.service";
import { assignPositionAction, reconcileFybAction, removePositionAction } from "@/app/admin/actions";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/dashboard/Icon";
import { PendingButton } from "@/components/PendingButton";
import { CampusTabs } from "@/components/app/CampusTabs";
import { MemberCombobox, type PickerMember } from "@/components/app/MemberCombobox";
import { memberPositions } from "@/modules/members/member-positions";
import { resolveCampusContext } from "@/lib/rbac/campus-context";

export default async function LeadershipPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; assigned?: string; updated?: string; reconciled?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["leadership:manage"]) && !can(actor, "system:manage", {})) {
    return <Notice tone="error">You do not have leadership management access.</Notice>;
  }
  const query = await searchParams;
  const campusContext = await resolveCampusContext(actor, ["leadership:manage"], query.campus);
  const campus = campusContext.selected;
  if (!campus) return <EmptyState message="No campus is available in your leadership scope." />;

  const [positions, members, fybTags] = await Promise.all([
    listCampusCouncil(campus.id),
    prisma.user.findMany({
      where: { campusId: campus.id, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        gender: true,
        academicLevel: true,
        department: true,
        photoFileId: true,
        unitMemberships: { where: { status: "ACTIVE" }, select: { role: true, unit: { select: { name: true, headDesignation: true } } } },
        familyHeadTerms: { where: { endedAt: null }, select: { family: { select: { academicLevel: true, identity: { select: { name: true } } } } } },
        leadershipAssignments: {
          where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
          select: { position: { select: { key: true, title: true } } },
        },
      },
      orderBy: { name: "asc" },
      take: 500,
    }),
    prisma.userTag.findMany({
      where: { tag: { key: "FYB_CORD" }, effectiveUntil: null, campusId: campus.id },
      include: { user: { select: { name: true } }, family: { include: { identity: true } } },
    }),
  ]);

  const returnTo = `${base}/leadership`;
  const pickerMembers: PickerMember[] = members.map((member) => ({
    id: member.id,
    name: member.name,
    campusKey: campus.key,
    academicLevel: member.academicLevel,
    department: member.department,
    photoUrl: member.photoFileId ? `/api/members/${member.id}/photo` : null,
    positions: memberPositions(member),
  }));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Governance"
        title="Main House Executive Council"
        description="Campus context controls the council records and every assignment candidate. Designations are identification; only approved role permissions grant access."
        actions={<ExportLinks type="leadership" params={{ campus: campus.id }} />}
      />
      {query.error ? <Notice tone="error">Action failed ({query.error}).</Notice> : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={campus.key}
        basePath={`${base}/leadership`}
        canSwitch={campusContext.canSwitch}
      />

      <div className="app-panel flex flex-wrap items-center justify-between gap-3 p-3">
        <div>
          <p className="text-sm font-semibold text-[var(--app-text)]">FYB Cord reconciliation · {campus.key}</p>
          <p className="text-xs text-[var(--app-text-muted)]">Every active 500L Family Head holds the FYB Cord on the same person and family-head record.</p>
          <p className="mt-1 text-xs text-[var(--app-text-subtle)]">{fybTags.length ? fybTags.map((tag) => `${tag.user.name} — ${tag.family?.identity.name ?? "unknown family"}`).join(" · ") : "No FYB Cord designations yet."}</p>
        </div>
        <form action={reconcileFybAction}><PendingButton label="Reconcile now" pendingLabel="Reconciling…" variant="secondary" className="px-3 py-1.5 text-xs" /></form>
      </div>

      <section className="space-y-2">
        <h2 className="text-sm font-semibold text-[var(--app-text)]">{campus.name} campus council</h2>
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[900px]">
              <thead><tr><th className="app-action-col"><span className="sr-only">Actions</span></th><th>Person</th><th>Position</th><th>Campus</th><th>Level</th><th>Status</th></tr></thead>
              <tbody>
                {positions.map((position) => {
                  const eligible = pickerMembers.filter((member) =>
                    position.key === "BROTHERS_CORD" ? members.find((row) => row.id === member.id)?.gender === "MALE"
                      : position.key === "SISTERS_WELFARE_CORD" ? members.find((row) => row.id === member.id)?.gender === "FEMALE"
                        : true,
                  );
                  if (position.assignments.length === 0) {
                    return (
                      <tr key={position.id}>
                        <td className="app-action-cell">
                          <RowActionMenu label={`Assign ${position.title}`}>
                            <form action={assignPositionAction} className="space-y-2 p-1.5">
                              <input type="hidden" name="campusId" value={campus.id} />
                              <input type="hidden" name="positionKey" value={position.key} />
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <MemberCombobox members={eligible} label="Eligible member" placeholder="Search eligible member" required />
                              <PendingButton label="Assign" pendingLabel="Assigning…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                <Icon name="check" className="h-4 w-4" /> Assign
                              </PendingButton>
                            </form>
                          </RowActionMenu>
                        </td>
                        <td className="text-[var(--app-text-muted)]">Vacant</td>
                        <td className="font-semibold text-[var(--app-text)]">{position.title}</td>
                        <td>{campus.key}</td>
                        <td>—</td>
                        <td><span className="text-xs text-[var(--app-text-subtle)]">Unassigned</span></td>
                      </tr>
                    );
                  }
                  return position.assignments.map((assignment) => (
                    <tr key={assignment.id}>
                      <td className="app-action-cell">
                        <RowActionMenu label={`Actions for ${position.title}`}>
                          <RowActionLink href={`${base}/members/${assignment.user.id}`} icon="eye">View member</RowActionLink>
                          <RowActionSeparator />
                          <form action={removePositionAction} data-row-menu-keep-open>
                            <input type="hidden" name="campusId" value={campus.id} />
                            <input type="hidden" name="positionKey" value={position.key} />
                            <input type="hidden" name="returnTo" value={returnTo} />
                            <ConfirmSubmit
                              label="End appointment"
                              pendingLabel="Ending…"
                              confirmLabel="End appointment"
                              title="End this appointment?"
                              description={`${assignment.user.name} will no longer hold ${position.title} at ${campus.key}. Their member account and history are kept.`}
                              className="app-menu-item app-menu-danger w-full justify-start"
                              icon="trash"
                            />
                          </form>
                        </RowActionMenu>
                      </td>
                      <td className="font-semibold text-[var(--app-text)]">{assignment.user.name}</td>
                      <td>{position.title}</td>
                      <td>{campus.key}</td>
                      <td>{assignment.user.academicLevel ? `${assignment.user.academicLevel}L` : "—"}</td>
                      <td><span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span></td>
                    </tr>
                  ));
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
