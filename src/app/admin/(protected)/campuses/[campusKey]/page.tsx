import { POSITION_ERROR_LABELS } from "@/modules/positions/position.types";
import { notFound } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { Card, EmptyState } from "@/components/ui";
import { RowActionGroupLabel, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { Icon } from "@/components/dashboard/Icon";
import { PendingButton } from "@/components/PendingButton";
import { can } from "@/lib/rbac/authorize";
import { listCampusCouncil } from "@/modules/leadership/leadership.service";
import { MemberCombobox, type PickerMember } from "@/components/app/MemberCombobox";
import { memberPositions } from "@/modules/members/member-positions";
import { AttendanceKpi } from "@/components/members/AttendanceKpi";
import { aggregateAttendanceKpis, getAttendanceKpis } from "@/modules/attendance/attendance-kpi.service";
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
  const { campusKey } = await params;
  const key = normalizeCampusKey(campusKey);
  if (!key) notFound();
  const { assigned, decided, error } = await searchParams;
  const campus = await prisma.campus.findUnique({ where: { key } });
  if (!campus) notFound();
  const base = actor.workspaceBase ?? `/admin/campuses/${campus.key.toLowerCase()}`;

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
        executiveAssignments: { where: { status: "ACTIVE", category: { in: ["ASSISTANT_BROTHERS_CORD", "ASSISTANT_SISTERS_CORD"] } }, select: { category: true, title: true, status: true } },
        leadershipAssignments: {
          where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
          select: { position: { select: { key: true, title: true } } },
        },
      },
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

  const returnTo = base;
  const pickerMembers: PickerMember[] = members.map((member) => ({
    id: member.id,
    name: member.name,
    campusKey: campus.key,
    academicLevel: member.academicLevel,
    department: member.department,
    photoUrl: member.photoFileId ? `/api/members/${member.id}/photo` : null,
    positions: memberPositions(member),
  }));
  const campusAttendance = aggregateAttendanceKpis(
    (await getAttendanceKpis(members.map((member) => member.id), { campusId: campus.id })).values(),
  );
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
      {error ? (
        <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">
          {POSITION_ERROR_LABELS[error] ?? `Action failed (${error}).`}
        </p>
      ) : null}

      <AttendanceKpi kpi={campusAttendance} label="Campus attendance consistency" />

      <Card title="Main House Executive Council" description="One compact row per holder. Vacant positions stay visible and assignable without expanding the page.">
        {council.length === 0 ? <EmptyState message="No council positions configured." /> : (
          <div className="app-assignment-list">
            {council.flatMap((position) => {
              const holders = position.assignments.length > 0 ? position.assignments : [null];
              return holders.map((assignment, index) => (
                <div key={`${position.id}-${assignment?.id ?? `vacant-${index}`}`} className="app-assignment-row">
                  <div className="app-assignment-person">
                    <p className="app-assignment-name">{assignment?.user.name ?? "Vacant"}</p>
                    <p className="app-assignment-meta">
                      {assignment
                        ? [assignment.user.academicLevel ? `${assignment.user.academicLevel}L` : null, assignment.user.gender ? assignment.user.gender.toLowerCase() : null]
                            .filter(Boolean)
                            .join(" · ") || "No profile details"
                        : "No holder"}
                    </p>
                  </div>
                  <span className="app-assignment-position"><span className="app-position-badge">{position.title}</span></span>
                  <span className="app-assignment-meta">{campus.key}</span>
                  {canManageLeadership ? (
                    <div className="app-assignment-actions">
                      <RowActionMenu label={`Manage ${position.title}`}>
                        <RowActionGroupLabel>Assign</RowActionGroupLabel>
                        <form action={assignPositionAction} className="space-y-2 p-1.5">
                          <input type="hidden" name="campusId" value={campus.id} />
                          <input type="hidden" name="positionKey" value={position.key} />
                          <input type="hidden" name="returnTo" value={returnTo} />
                          <MemberCombobox
                            members={pickerMembers.filter((member) =>
                              position.key === "BROTHERS_CORD"
                                ? members.find((row) => row.id === member.id)?.gender === "MALE"
                                : position.key === "SISTERS_WELFARE_CORD"
                                  ? members.find((row) => row.id === member.id)?.gender === "FEMALE"
                                  : true,
                            )}
                            label="Eligible member"
                            placeholder="Search member"
                            required
                          />
                          <PendingButton label="Assign" pendingLabel="Assigning…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start" />
                        </form>
                        {assignment ? (
                          <>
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
                          </>
                        ) : null}
                      </RowActionMenu>
                    </div>
                  ) : null}
                </div>
              ));
            })}
          </div>
        )}
        <p className="mt-3 text-xs text-[var(--app-text-subtle)]">
          Unit Heads also sit on the council; they are assigned on each unit page. The 500L Family LC holds the FYB Cord designation on the forum page.
        </p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Forums">
          <ul className="app-assignment-list text-sm">
            {families.map((family) => (
              <li key={family.id} className="app-assignment-row">
                <div className="app-assignment-person">
                  <a className="app-assignment-name text-[var(--app-link)] hover:underline" href={`${base}/families/${family.id}`}>
                    {family.identity.name} ({family.academicLevel}L)
                  </a>
                  <p className="app-assignment-meta">
                    Head: {family.headTerms[0]?.user.name ?? "Vacant"}
                    {family.academicLevel === "500" && family.headTerms[0] ? " · FYB Cord" : ""}
                    {" · "}{family._count.memberships} members · {family._count.applications} applications
                  </p>
                </div>
                <span className="app-assignment-position"><span className="app-position-badge">{family.identity.name} Family Head</span></span>
                {canManageFamilies && family.headTerms.length === 0 ? (
                  <div className="app-assignment-actions">
                    <RowActionMenu label={`Assign ${family.identity.name} Family Head`}>
                      <form action={assignFamilyHeadAction} className="space-y-2 p-1.5">
                        <input type="hidden" name="familyId" value={family.id} />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <MemberCombobox
                          members={pickerMembers.filter((member) => member.academicLevel === family.academicLevel)}
                          label="Family Head"
                          placeholder="Search member in this level"
                          required
                        />
                        <PendingButton label="Assign" pendingLabel="Assigning…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start" />
                      </form>
                    </RowActionMenu>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>

        <Card title="Units">
          <ul className="app-assignment-list text-sm">
            {units.map((unit) => (
              <li key={unit.id} className="app-assignment-row">
                <div className="app-assignment-person">
                  <a className="app-assignment-name text-[var(--app-link)] hover:underline" href={`${base}/units/${unit.id}`}>{unit.name}</a>
                  <p className="app-assignment-meta">Head: {unit.memberships[0]?.user.name ?? "Vacant"} · {unit._count.memberships} members · {unit._count.applications} applications</p>
                </div>
                <span className="app-assignment-position"><span className="app-position-badge">{unit.headDesignation}</span></span>
                {canManageUnits && unit.memberships.length === 0 ? (
                  <div className="app-assignment-actions">
                    <RowActionMenu label={`Assign ${unit.headDesignation}`}>
                      <form action={assignUnitHeadAction} className="space-y-2 p-1.5">
                        <input type="hidden" name="unitId" value={unit.id} />
                        <input type="hidden" name="returnTo" value={returnTo} />
                        <MemberCombobox members={pickerMembers} label="Unit Head" placeholder="Search member" required />
                        <PendingButton label="Assign" pendingLabel="Assigning…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start" />
                      </form>
                    </RowActionMenu>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Pending forum applications">
          {familyApplications.length === 0 ? <EmptyState message="No pending family applications." /> : (
            <div className="app-table-wrap">
              <table className="app-table min-w-[560px]">
                <thead><tr><th>Applicant</th><th>Forum</th><th>Applied</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
                <tbody>
                  {familyApplications.map((application) => (
                    <tr key={application.id}>

                      <td className="max-w-[13rem]"><span className="block truncate font-semibold text-[var(--app-text)]">{application.user.name}</span></td>
                      <td className="max-w-[12rem]"><span className="block truncate">{application.family.identity.name}</span></td>
                      <td className="whitespace-nowrap text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                    <td className="app-action-cell">
                        {canManageFamilies ? (
                          <RowActionMenu label={`Actions for ${application.user.name} family application`}>
                            <RowActionGroupLabel>Decision</RowActionGroupLabel>
                            <form action={decideFamilyApplicationAction} className="p-1">
                              <input type="hidden" name="applicationId" value={application.id} />
                              <input type="hidden" name="decision" value="APPROVED" />
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <PendingButton label="Approve" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                <Icon name="check" className="h-4 w-4" /> Approve
                              </PendingButton>
                            </form>
                            <RowActionSeparator />
                            <form action={decideFamilyApplicationAction} className="p-1">
                              <input type="hidden" name="applicationId" value={application.id} />
                              <input type="hidden" name="decision" value="REJECTED" />
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <PendingButton label="Reject" pendingLabel="Rejecting…" variant="plain" className="app-menu-item app-menu-danger w-full justify-start">
                                <Icon name="close" className="h-4 w-4" /> Reject
                              </PendingButton>
                            </form>
                          </RowActionMenu>
                        ) : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>

        <Card title="Pending unit applications">
          {unitApplications.length === 0 ? <EmptyState message="No pending unit applications." /> : (
            <div className="app-table-wrap">
              <table className="app-table min-w-[560px]">
                <thead><tr><th>Applicant</th><th>Unit</th><th>Applied</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
                <tbody>
                  {unitApplications.map((application) => (
                    <tr key={application.id}>

                      <td className="max-w-[13rem]"><span className="block truncate font-semibold text-[var(--app-text)]">{application.user.name}</span></td>
                      <td className="max-w-[12rem]"><span className="block truncate">{application.unit.name}</span></td>
                      <td className="whitespace-nowrap text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                    <td className="app-action-cell">
                        {canManageUnits ? (
                          <RowActionMenu label={`Actions for ${application.user.name} unit application`}>
                            <RowActionGroupLabel>Decision</RowActionGroupLabel>
                            <form action={decideUnitApplicationAction} className="p-1">
                              <input type="hidden" name="applicationId" value={application.id} />
                              <input type="hidden" name="decision" value="APPROVED" />
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <PendingButton label="Approve" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                <Icon name="check" className="h-4 w-4" /> Approve
                              </PendingButton>
                            </form>
                            <RowActionSeparator />
                            <form action={decideUnitApplicationAction} className="p-1">
                              <input type="hidden" name="applicationId" value={application.id} />
                              <input type="hidden" name="decision" value="REJECTED" />
                              <input type="hidden" name="returnTo" value={returnTo} />
                              <PendingButton label="Reject" pendingLabel="Rejecting…" variant="plain" className="app-menu-item app-menu-danger w-full justify-start">
                                <Icon name="close" className="h-4 w-4" /> Reject
                              </PendingButton>
                            </form>
                          </RowActionMenu>
                        ) : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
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
