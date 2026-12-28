import Link from "next/link";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { campusShortName } from "@/lib/campus-label";
import { prisma } from "@/lib/db/client";
import { campusOwners, type CampusOwner } from "@/lib/db/campus-owner";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, canManageAdministrativeAssignments, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listCampusCouncil } from "@/modules/leadership/leadership.service";
import {
  assignFamilyHeadAction,
  assignPositionAction,
  assignUnitHeadAction,
  reconcileFybAction,
  removeFamilyHeadAction,
  removePositionAction,
  removeUnitHeadAction,
} from "@/app/admin/actions";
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
          select: {
            role: true,
            positionTitle: true,
            user: { select: { id: true, name: true, academicLevel: true, gender: true } },
          },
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

  const unitHeads = units.map((unit) => ({
    unit,
    head: unit.memberships.find((membership) => membership.role === "HEAD") ?? null,
  }));
  const familyHeads = families.map((family) => ({
    family,
    head: family.headTerms[0] ?? null,
  }));
  const otherExecutiveRows = [
    ...units.flatMap((unit) =>
      unit.memberships
        .filter((membership) => membership.role !== "HEAD")
        .map((membership) => ({
          key: `${unit.id}-${membership.user.id}`,
          userId: membership.user.id,
          name: membership.user.name,
          position: membership.positionTitle || `${unit.name} Unit Exco ${owner.key}`,
          classification: "Unit Exco",
          scope: `${unit.name} Unit · ${owner.key}`,
          href: `/units/${unit.id}`,
        })),
    ),
    ...families.flatMap((family) =>
      family.memberships.map((membership) => ({
        key: `${family.id}-exec-${membership.user.id}`,
        userId: membership.user.id,
        name: membership.user.name,
        position: membership.positionTitle || `${family.identity.name} Family Exco ${owner.key}`,
        classification: "Family Exco",
        scope: `${family.identity.name} Family · ${owner.key}`,
        href: `/families/${family.id}`,
      })),
    ),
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

  return { owner, positions, members, fybTags, unitHeads, familyHeads, otherExecutiveRows, pickerMembers };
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
      {query.assigned ? <Notice tone="success">Leadership assignment saved.</Notice> : null}
      {query.updated ? <Notice tone="success">Leadership record updated.</Notice> : null}
      {query.reconciled ? <Notice tone="success">FYB Cord designations reconciled.</Notice> : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/leadership`}
        canSwitch={campusContext.canSwitch}
        includeAll={actor.isSuperAdmin}
      />

      {councils.length === 0 ? <EmptyState message="No campus is available in your leadership scope." /> : null}

      {councils.map(({ owner, positions, members, fybTags, unitHeads, familyHeads, otherExecutiveRows, pickerMembers }) => {
        const returnTo = selectedCampus ? `${base}/leadership?campus=${selectedCampus.key.toLowerCase()}` : `${base}/leadership`;
        const canManageCampusAssignments = canManageAdministrativeAssignments(actor, owner.campusId);
        const canManageUnitHeads =
          canManageCampusAssignments &&
          (can(actor, "units:manage", { campusId: owner.campusId }) || can(actor, "leadership:manage", { campusId: owner.campusId }));
        const canManageFamilyHeads =
          canManageCampusAssignments && can(actor, "families:head.assign", { campusId: owner.campusId });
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
              <div>
                <h2 className="text-sm font-semibold text-[var(--app-text)]">Main House Excos · {owner.key}</h2>
                <p className="text-xs text-[var(--app-text-muted)]">
                  {campusShortName(owner.campusName)} campus positions. Unit Heads also sit on the Main House Executive Council and are assigned in the Unit Heads section below.
                </p>
              </div>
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
              <div>
                <h2 className="text-sm font-semibold text-[var(--app-text)]">Unit Heads · {owner.key}</h2>
                <p className="text-xs text-[var(--app-text-muted)]">Unit Heads are Main House Excos and receive administrative access to their own unit only. Assignments use the existing unit-head workflow.</p>
              </div>
              <div className="app-panel overflow-hidden">
                <div className="app-table-wrap">
                  <table className="app-table min-w-[820px]">
                    <thead>
                      <tr><th>Unit</th><th>Unit Head</th><th>Designation</th><th>Campus</th><th>Status</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr>
                    </thead>
                    <tbody>
                      {unitHeads.length === 0 ? (
                        <tr><td colSpan={6} className="text-[var(--app-text-muted)]">No active units recorded yet.</td></tr>
                      ) : unitHeads.map(({ unit, head }) => {
                        const eligible = pickerMembers.filter((member) => member.id !== head?.user.id);
                        return (
                          <tr key={unit.id}>
                            <td className="font-semibold text-[var(--app-text)]">{unit.name}</td>
                            <td>
                              <div className="font-semibold text-[var(--app-text)]">{head?.user.name ?? "Vacant"}</div>
                              <div className="text-[11px] text-[var(--app-text-muted)]">
                                {head
                                  ? [head.user.academicLevel ? `${head.user.academicLevel}L` : null, head.user.gender?.toLowerCase()]
                                      .filter(Boolean)
                                      .join(" · ") || "No profile details"
                                  : "No holder"}
                              </div>
                            </td>
                            <td><span className="app-position-badge">{unit.headDesignation}</span></td>
                            <td>{owner.key}</td>
                            <td>
                              {head ? (
                                <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span>
                              ) : (
                                <span className="text-xs text-[var(--app-text-subtle)]">Unassigned</span>
                              )}
                            </td>
                            <td className="app-action-cell">
                              {canManageUnitHeads ? (
                                <RowActionMenu label={`Manage ${unit.name} Unit Head`}>
                                  <form action={assignUnitHeadAction} className="space-y-2 p-1.5">
                                    <input type="hidden" name="unitId" value={unit.id} />
                                    <input type="hidden" name="campusId" value={owner.campusId} />
                                    <input type="hidden" name="campusKey" value={owner.key} />
                                    <input type="hidden" name="returnTo" value={returnTo} />
                                    {head ? <input type="hidden" name="replace" value="1" /> : null}
                                    <MemberCombobox
                                      members={eligible}
                                      label={head ? "Replacement Unit Head" : "Unit Head"}
                                      placeholder="Search eligible member"
                                      required
                                    />
                                    <PendingButton
                                      label={head ? "Replace Unit Head" : "Set Unit Head"}
                                      pendingLabel={head ? "Replacing…" : "Assigning…"}
                                      variant="plain"
                                      className="app-menu-item app-menu-positive w-full justify-start"
                                    >
                                      <Icon name="check" className="h-4 w-4" /> {head ? "Replace Unit Head" : "Set Unit Head"}
                                    </PendingButton>
                                  </form>
                                  {head ? (
                                    <>
                                      <RowActionSeparator />
                                      <form action={removeUnitHeadAction} data-row-menu-keep-open>
                                        <input type="hidden" name="unitId" value={unit.id} />
                                        <input type="hidden" name="campusId" value={owner.campusId} />
                                        <input type="hidden" name="campusKey" value={owner.key} />
                                        <input type="hidden" name="returnTo" value={returnTo} />
                                        <ConfirmSubmit
                                          label="End Unit Head appointment"
                                          pendingLabel="Ending…"
                                          confirmLabel="End appointment"
                                          title="End this Unit Head appointment?"
                                          description={`${head.user.name} will remain a unit member but lose the ${unit.headDesignation} designation and administrative access.`}
                                          className="app-menu-item app-menu-danger w-full justify-start"
                                          icon="trash"
                                        />
                                      </form>
                                    </>
                                  ) : null}
                                </RowActionMenu>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <div>
                <h2 className="text-sm font-semibold text-[var(--app-text)]">Family Heads · {owner.key}</h2>
                <p className="text-xs text-[var(--app-text-muted)]">Family LC appointments for each forum. The 500L Family LC also holds the FYB Cord on the same person and record.</p>
              </div>
              <div className="app-panel overflow-hidden">
                <div className="app-table-wrap">
                  <table className="app-table min-w-[940px]">
                    <thead>
                      <tr><th>Forum</th><th>Level</th><th>Family Head</th><th>Appointment</th><th>Campus</th><th>Status</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr>
                    </thead>
                    <tbody>
                      {familyHeads.length === 0 ? (
                        <tr><td colSpan={7} className="text-[var(--app-text-muted)]">No active forums recorded yet.</td></tr>
                      ) : familyHeads.map(({ family, head }) => {
                        const eligible = pickerMembers.filter((member) => member.academicLevel === family.academicLevel && member.id !== head?.user.id);
                        const appointment = family.academicLevel === "500" ? "Family LC · FYB Cord" : "Family LC";
                        return (
                          <tr key={family.id}>
                            <td className="font-semibold text-[var(--app-text)]">{family.identity.name}</td>
                            <td>{family.academicLevel}L</td>
                            <td className="font-semibold text-[var(--app-text)]">{head?.user.name ?? "Vacant"}</td>
                            <td><span className="app-position-badge">{appointment}</span></td>
                            <td>{owner.key}</td>
                            <td>
                              {head ? (
                                <span className="rounded bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">Active</span>
                              ) : (
                                <span className="text-xs text-[var(--app-text-subtle)]">Unassigned</span>
                              )}
                            </td>
                            <td className="app-action-cell">
                              {canManageFamilyHeads ? (
                                <RowActionMenu label={`Manage ${family.identity.name} Family Head`}>
                                  <form action={assignFamilyHeadAction} className="space-y-2 p-1.5">
                                    <input type="hidden" name="familyId" value={family.id} />
                                    <input type="hidden" name="campusId" value={owner.campusId} />
                                    <input type="hidden" name="campusKey" value={owner.key} />
                                    <input type="hidden" name="returnTo" value={returnTo} />
                                    {head ? <input type="hidden" name="replace" value="1" /> : null}
                                    <MemberCombobox
                                      members={eligible}
                                      label={head ? "Replacement Family Head" : "Family Head"}
                                      placeholder="Search member in this level"
                                      required
                                    />
                                    <PendingButton
                                      label={head ? "Replace Family Head" : "Set Family Head"}
                                      pendingLabel={head ? "Replacing…" : "Assigning…"}
                                      variant="plain"
                                      className="app-menu-item app-menu-positive w-full justify-start"
                                    >
                                      <Icon name="check" className="h-4 w-4" /> {head ? "Replace Family Head" : "Set Family Head"}
                                    </PendingButton>
                                  </form>
                                  {head ? (
                                    <>
                                      <RowActionSeparator />
                                      <form action={removeFamilyHeadAction} data-row-menu-keep-open>
                                        <input type="hidden" name="familyId" value={family.id} />
                                        <input type="hidden" name="campusId" value={owner.campusId} />
                                        <input type="hidden" name="campusKey" value={owner.key} />
                                        <input type="hidden" name="returnTo" value={returnTo} />
                                        <ConfirmSubmit
                                          label="End Family Head appointment"
                                          pendingLabel="Ending…"
                                          confirmLabel="End appointment"
                                          title="End this Family Head appointment?"
                                          description={`${head.user.name} will remain a forum member but lose the ${family.identity.name} Family LC designation and administrative access.`}
                                          className="app-menu-item app-menu-danger w-full justify-start"
                                          icon="trash"
                                        />
                                      </form>
                                    </>
                                  ) : null}
                                </RowActionMenu>
                              ) : null}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="space-y-2">
              <h2 className="text-sm font-semibold text-[var(--app-text)]">Other unit and family executives · {owner.key}</h2>
              <p className="text-xs text-[var(--app-text-muted)]">Unit Excos and Family Excos in this campus. Official positions are shown separately from classification; these designations grant no administrative access.</p>
              <div className="app-panel overflow-hidden">
                <div className="app-table-wrap">
                  <table className="app-table min-w-[760px]">
                    <thead><tr><th>Person</th><th>Official position</th><th>Classification</th><th>Scope</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr></thead>
                    <tbody>
                      {otherExecutiveRows.length === 0 ? (
                        <tr><td colSpan={5} className="text-[var(--app-text-muted)]">No other unit or family executives recorded yet.</td></tr>
                      ) : otherExecutiveRows.map((row) => {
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
