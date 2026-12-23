import Link from "next/link";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { campusShortName } from "@/lib/campus-label";
import { prisma } from "@/lib/db/client";
import { campusOwners, type CampusOwner } from "@/lib/db/campus-owner";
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
import { adminCampusSectionPath } from "@/lib/routes";

async function loadCampusCouncil(owner: CampusOwner) {
  const [positions, members, fybTags, units, families] = await Promise.all([
    listCampusCouncil(owner.campusId, owner.db),
    owner.db.user.findMany({
      where: { campusId: owner.campusId, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        gender: true,
        academicLevel: true,
        department: true,
        photoFileId: true,
        unitMemberships: { where: { status: "ACTIVE" }, select: { role: true, unit: { select: { name: true, headDesignation: true } } } },
        familyHeadTerms: { where: { endedAt: null }, select: { family: { select: { academicLevel: true, identity: { select: { name: true } } } } } },
        executiveAssignments: { where: { status: "ACTIVE", category: { in: ["ASSISTANT_BROTHERS_CORD", "ASSISTANT_SISTERS_CORD"] } }, select: { category: true, title: true, status: true } },
        leadershipAssignments: {
          where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
          select: { position: { select: { key: true, title: true } } },
        },
      },
      orderBy: { name: "asc" },
      take: 500,
    }),
    owner.db.userTag.findMany({
      where: { tag: { key: "FYB_CORD" }, effectiveUntil: null, campusId: owner.campusId },
      include: { user: { select: { name: true } }, family: { include: { identity: true } } },
    }),
    owner.db.unit.findMany({
      where: { campusId: owner.campusId, isActive: true },
      select: {
        id: true,
        name: true,
        headDesignation: true,
        memberships: {
          where: { status: "ACTIVE", role: { in: ["HEAD", "EXECUTIVE"] } },
          select: { role: true, positionTitle: true, user: { select: { id: true, name: true } } },
        },
      },
      orderBy: { name: "asc" },
    }),
    owner.db.campusFamily.findMany({
      where: { campusId: owner.campusId, isActive: true },
      select: {
        id: true,
        academicLevel: true,
        identity: { select: { name: true } },
        headTerms: { where: { endedAt: null }, select: { user: { select: { id: true, name: true } } } },
        memberships: {
          where: { status: "ACTIVE", role: "EXECUTIVE" },
          select: { positionTitle: true, user: { select: { id: true, name: true } } },
        },
      },
      orderBy: { academicLevel: "asc" },
    }),
  ]);

  const leadershipRows = [
    ...units.flatMap((unit) =>
      unit.memberships.map((membership) => ({
        key: `${unit.id}-${membership.user.id}`,
        userId: membership.user.id,
        name: membership.user.name,
        position:
          membership.role === "HEAD"
            ? `${unit.headDesignation} ${owner.key}`
            : membership.positionTitle || `${unit.name} Unit Exco ${owner.key}`,
        classification: membership.role === "HEAD" ? "Main House · Unit Cord" : "Unit Exco",
        scope: `${unit.name} Unit · ${owner.key}`,
        href: `/units/${unit.id}`,
      })),
    ),
    ...families.flatMap((family) => [
      ...family.headTerms.map((term) => ({
        key: `${family.id}-head-${term.user.id}`,
        userId: term.user.id,
        name: term.user.name,
        position: `${family.identity.name} Family LC ${owner.key}`,
        classification: family.academicLevel === "500" ? "Family LC · FYB Cord" : "Family LC",
        scope: `${family.identity.name} Family · ${owner.key}`,
        href: `/families/${family.id}`,
      })),
      ...family.memberships.map((membership) => ({
        key: `${family.id}-exec-${membership.user.id}`,
        userId: membership.user.id,
        name: membership.user.name,
        position: membership.positionTitle || `${family.identity.name} Family Exco ${owner.key}`,
        classification: "Family Exco",
        scope: `${family.identity.name} Family · ${owner.key}`,
        href: `/families/${family.id}`,
      })),
    ]),
  ].sort((a, b) => a.scope.localeCompare(b.scope) || a.position.localeCompare(b.position) || a.name.localeCompare(b.name));

  const pickerMembers: PickerMember[] = members.map((member) => ({
    id: member.id,
    name: member.name,
    campusKey: owner.key,
    academicLevel: member.academicLevel,
    department: member.department,
    photoUrl: member.photoFileId ? `/api/members/${member.id}/photo` : null,
    positions: memberPositions({ ...member, campus: { key: owner.key } }),
  }));

  return { owner, positions, members, fybTags, leadershipRows, pickerMembers };
}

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
  const globalDirectory = Boolean(actor.isSuperAdmin && !query.campus && !actor.workspaceBase?.includes("/campus"));
  const selectedCampus = globalDirectory ? null : campusContext.selected;
  const owners = globalDirectory
    ? await campusOwners()
    : selectedCampus
      ? [{ key: selectedCampus.key as "GK" | "BOSSO", db: prisma, campusId: selectedCampus.id, campusName: selectedCampus.name }]
      : [];
  const councils = await Promise.all(owners.map(loadCampusCouncil));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Governance"
        title={globalDirectory ? "Global Main House councils" : "Main House Executive Council"}
        description="Campus councils and designations."
        actions={selectedCampus ? <ExportLinks type="leadership" params={{ campus: selectedCampus.id }} /> : null}
      />
      {query.error ? <Notice tone="error">Action failed ({query.error}).</Notice> : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/leadership`}
        canSwitch={campusContext.canSwitch}
        includeAll={actor.isSuperAdmin}
      />

      {councils.length === 0 ? <EmptyState message="No campus is available in your leadership scope." /> : null}

      {councils.map(({ owner, positions, members, fybTags, leadershipRows, pickerMembers }) => {
        const returnTo = `${base}/leadership`;
        return (
          <section key={owner.key} className="space-y-3">
            <div className="app-panel flex flex-wrap items-center justify-between gap-3 p-3">
              <div>
                <p className="text-sm font-semibold text-[var(--app-text)]">FYB Cord reconciliation · {owner.key}</p>
                <p className="text-xs text-[var(--app-text-muted)]">Every active 500L Family Head holds the FYB Cord on the same person and family-head record.</p>
                <p className="mt-1 text-xs text-[var(--app-text-subtle)]">{fybTags.length ? fybTags.map((tag) => `${tag.user.name} — ${tag.family?.identity.name ?? "unknown family"}`).join(" · ") : "No FYB Cord designations yet."}</p>
              </div>
              <form action={reconcileFybAction}>
                <input type="hidden" name="returnTo" value={returnTo} />
                <PendingButton label="Reconcile now" pendingLabel="Reconciling…" variant="secondary" className="px-3 py-1.5 text-xs" />
              </form>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[var(--app-text)]">{campusShortName(owner.campusName)} campus council</h2>
              <div className="app-panel overflow-hidden">
                <div className="app-table-wrap">
                  <table className="app-table min-w-[900px]">
                    <thead><tr><th>Person</th><th>Position</th><th>Campus</th><th>Level</th><th>Status</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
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

                              <td className="text-[var(--app-text-muted)]">Vacant</td>
                              <td className="font-semibold text-[var(--app-text)]">{position.title}</td>
                              <td>{owner.key}</td>
                              <td>—</td>
                              <td><span className="text-xs text-[var(--app-text-subtle)]">Unassigned</span></td>
                            <td className="app-action-cell">
                                <RowActionMenu label={`Assign ${position.title}`}>
                                  <form action={assignPositionAction} className="space-y-2 p-1.5">
                                    <input type="hidden" name="campusId" value={owner.campusId} />
                                    <input type="hidden" name="campusKey" value={owner.key} />
                                    <input type="hidden" name="positionKey" value={position.key} />
                                    <input type="hidden" name="returnTo" value={returnTo} />
                                    <MemberCombobox members={eligible} label="Eligible member" placeholder="Search eligible member" required />
                                    <PendingButton label="Assign" pendingLabel="Assigning…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                      <Icon name="check" className="h-4 w-4" /> Assign
                                    </PendingButton>
                                  </form>
                                </RowActionMenu>
                              </td>
                    </tr>
                          );
                        }
                        return position.assignments.map((assignment) => {
                          const memberHref = adminCampusSectionPath(actor, owner.key, `/members/${assignment.user.id}`);
                          return (
                            <ClickableTableRow key={`${owner.key}:${assignment.id}`} href={memberHref}>

                              <td className="font-semibold text-[var(--app-text)]"><Link href={memberHref} className="hover:text-[var(--app-link)]">{assignment.user.name}</Link></td>
                              <td>{position.title}</td>
                              <td>{owner.key}</td>
                              <td>{assignment.user.academicLevel ? `${assignment.user.academicLevel}L` : "—"}</td>
                              <td><span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span></td>
                            <td className="app-action-cell">
                                <RowActionMenu label={`Actions for ${position.title}`}>
                                  <RowActionLink href={memberHref} icon="eye">View member</RowActionLink>
                                  <RowActionSeparator />
                                  <form action={assignPositionAction} className="space-y-2 p-1.5">
                                    <input type="hidden" name="campusId" value={owner.campusId} />
                                    <input type="hidden" name="campusKey" value={owner.key} />
                                    <input type="hidden" name="positionKey" value={position.key} />
                                    <input type="hidden" name="returnTo" value={returnTo} />
                                    <input type="hidden" name="replace" value="1" />
                                    <MemberCombobox members={eligible.filter((member) => member.id !== assignment.user.id)} label="Replacement" placeholder="Search eligible member" required />
                                    <PendingButton label="Replace holder" pendingLabel="Replacing…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                      <Icon name="check" className="h-4 w-4" /> Replace holder
                                    </PendingButton>
                                  </form>
                                  <RowActionSeparator />
                                  <form action={removePositionAction} data-row-menu-keep-open>
                                    <input type="hidden" name="campusId" value={owner.campusId} />
                                    <input type="hidden" name="campusKey" value={owner.key} />
                                    <input type="hidden" name="positionKey" value={position.key} />
                                    <input type="hidden" name="returnTo" value={returnTo} />
                                    <ConfirmSubmit
                                      label="End appointment"
                                      pendingLabel="Ending…"
                                      confirmLabel="End appointment"
                                      title="End this appointment?"
                                      description={`${assignment.user.name} will no longer hold ${position.title} at ${owner.key}. Their member account and history are kept.`}
                                      className="app-menu-item app-menu-danger w-full justify-start"
                                      icon="trash"
                                    />
                                  </form>
                                </RowActionMenu>
                              </td>
                    </ClickableTableRow>
                          );
                        });
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[var(--app-text)]">Leadership directory · {owner.key}</h2>
              <p className="text-xs text-[var(--app-text-muted)]">Family LCs, Family Excos, Unit Cords, Unit Excos and FYB Cords in this campus. Official positions are shown separately from classification; only approved roles grant administrative access.</p>
              <div className="app-panel overflow-hidden">
                <div className="app-table-wrap">
                  <table className="app-table min-w-[760px]">
                    <thead><tr><th>Person</th><th>Official position</th><th>Classification</th><th>Scope</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                      {leadershipRows.length === 0 ? (
                        <tr><td colSpan={5} className="text-[var(--app-text-muted)]">No forum or unit executives recorded yet.</td></tr>
                      ) : leadershipRows.map((row) => {
                        const memberHref = adminCampusSectionPath(actor, owner.key, `/members/${row.userId}`);
                        const manageHref = adminCampusSectionPath(actor, owner.key, row.href);
                        return (
                          <ClickableTableRow key={`${owner.key}:${row.key}`} href={manageHref}>
                            <td className="font-semibold text-[var(--app-text)]"><Link href={memberHref} className="hover:text-[var(--app-link)]">{row.name}</Link></td>
                            <td><span className="app-position-badge">{row.position}</span></td>
                            <td className="text-[11px] text-[var(--app-text-muted)]">{row.classification}</td>
                            <td className="text-[11px] text-[var(--app-text-secondary)]">{row.scope}</td>
                            <td className="app-action-cell">
                              <RowActionMenu label={`Actions for ${row.name}`}>
                                <RowActionLink href={manageHref} icon="eye">Manage</RowActionLink>
                              </RowActionMenu>
                            </td>
                          </ClickableTableRow>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>
        );
      })}
    </div>
  );
}
