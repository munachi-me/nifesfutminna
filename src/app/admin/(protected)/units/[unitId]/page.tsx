import Link from "next/link";
import { POSITION_ERROR_LABELS } from "@/modules/positions/position.types";
import { notFound } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { campusShortName } from "@/lib/campus-label";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can } from "@/lib/rbac/authorize";
import { MemberCombobox, type PickerMember } from "@/components/app/MemberCombobox";
import { MemberReference } from "@/components/members/MemberReference";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { RowActionGroupLabel, RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { EntityFormDialog } from "@/components/crud/EntityFormDialog";
import { FormField, FormGrid } from "@/components/crud/FormField";
import { CrudDialogTrigger } from "@/components/crud/CrudDialogTrigger";
import { memberPositions } from "@/modules/members/member-positions";
import { AttendanceKpi } from "@/components/members/AttendanceKpi";
import { aggregateAttendanceKpis, EMPTY_ATTENDANCE_KPI, getAttendanceKpis } from "@/modules/attendance/attendance-kpi.service";
import {
  addUnitMemberAction,
  appointUnitAnnouncementExcoAction,
  assignUnitExecutiveAction,
  assignUnitHeadAction,
  decideUnitApplicationAction,
  removeUnitExecutiveAction,
  removeUnitHeadAction,
  revokeAnnouncementExcoAction,
  setMembershipStatusAction,
  updateUnitAction,
} from "@/app/admin/actions";

export default async function UnitAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ unitId: string }>;
  searchParams: Promise<{ decided?: string; assigned?: string; updated?: string; memberAdded?: string; exco?: string; excoRemoved?: string; executive?: string; executiveRemoved?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { unitId } = await params;
  const { error, exco, excoRemoved, executive, executiveRemoved, updated, memberAdded } = await searchParams;

  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    include: {
      campus: true,
      memberships: {
        include: {
          user: { select: { id: true, name: true, gender: true, academicLevel: true, department: true, photoFileId: true } },
        },
        orderBy: [{ status: "asc" }, { role: "asc" }, { joinedAt: "asc" }],
      },
      applications: {
        where: { status: "PENDING" },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!unit) notFound();
  const allowed = can(actor, "units:manage", { unitId: unit.id }) || can(actor, "units:manage", { campusId: unit.campusId }) || can(actor, "system:manage");
  if (!allowed) return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have access to this unit.</p>;

  const activeMemberships = unit.memberships.filter((membership) => membership.status === "ACTIVE");
  const formerMemberships = unit.memberships.filter((membership) => membership.status !== "ACTIVE");
  const activeMemberIds = new Set(activeMemberships.map((membership) => membership.userId));
  const canManageCampusUnits = can(actor, "units:manage", { campusId: unit.campusId });
  const candidates = await prisma.user.findMany({
    where: canManageCampusUnits
      ? { campusId: unit.campusId, status: "ACTIVE" }
      : { status: "ACTIVE", unitMemberships: { some: { unitId: unit.id, status: "ACTIVE" } } },
    select: {
      id: true,
      name: true,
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
  });
  const canDecide = can(actor, "units:membership.decide", { unitId: unit.id }) || can(actor, "units:membership.decide", { campusId: unit.campusId });
  const canManage = can(actor, "units:manage", { unitId: unit.id }) || can(actor, "units:manage", { campusId: unit.campusId });
  const now = new Date();
  const announcementExcos = await prisma.roleAssignment.findMany({
    where: {
      unitId: unit.id,
      role: { key: "UNIT_ANNOUNCEMENTS_EXECUTIVE" },
      effectiveFrom: { lte: now },
      OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
    },
    include: { user: { select: { id: true, name: true } } },
    orderBy: { createdAt: "desc" },
  });
  const excoUserIds = new Set(announcementExcos.map((assignment) => assignment.userId));
  const excoCandidates = activeMemberships.filter(
    (membership) => membership.role !== "HEAD" && !excoUserIds.has(membership.user.id),
  );
  const pickerMembers: PickerMember[] = candidates.map((candidate) => ({
    id: candidate.id,
    name: candidate.name,
    campusKey: unit.campus.key,
    academicLevel: candidate.academicLevel,
    department: candidate.department,
    photoUrl: candidate.photoFileId ? `/api/members/${candidate.id}/photo` : null,
    positions: memberPositions(candidate),
  }));
  const excoPickerMembers: PickerMember[] = pickerMembers.filter((member) =>
    excoCandidates.some((membership) => membership.user.id === member.id),
  );
  const memberPickerMembers: PickerMember[] = activeMemberships
    .filter((membership) => membership.role !== "HEAD")
    .map((membership) => ({
      id: membership.user.id,
      name: membership.user.name,
      campusKey: unit.campus.key,
      academicLevel: membership.user.academicLevel,
      department: membership.user.department,
      photoUrl: membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null,
      positions: [],
    }));
  const addCandidates = pickerMembers.filter((member) => !activeMemberIds.has(member.id));
  const attendance = await getAttendanceKpis(activeMemberships.map((membership) => membership.user.id), { campusId: unit.campusId, unitId: unit.id });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Unit administration"
        title={unit.name}
        description={`${campusShortName(unit.campus.name)} · ${unit.headDesignation}${unit.alias ? ` · ${unit.alias}` : ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManage && addCandidates.length > 0 ? (
              <EntityFormDialog
                triggerLabel="Add member"
                triggerIcon="plus"
                triggerVariant="primary"
                title="Add an existing member"
                description="Add a member directly. Members can belong to multiple units; existing history is preserved."
                action={addUnitMemberAction}
                submitLabel="Add member"
                pendingLabel="Adding…"
                size="md"
              >
                <input type="hidden" name="unitId" value={unit.id} />
                <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                <MemberCombobox members={addCandidates} label="Member" placeholder="Search member by name" required />
              </EntityFormDialog>
            ) : null}
            <StatusBadge status={unit.isActive ? "ACTIVE" : "ARCHIVED"} />
          </div>
        }
      />
      {updated ? <Notice tone="success">Unit record updated.</Notice> : null}
      {memberAdded ? <Notice tone="success">Member added to the unit.</Notice> : null}
      {error ? (
        <Notice tone="error">
          {POSITION_ERROR_LABELS[error] ?? `That unit change could not be completed (${error}).`}
        </Notice>
      ) : null}
      {executive ? <Notice tone="success">Unit executive position saved. It is a designation only and grants no administrative access.</Notice> : null}
      {executiveRemoved ? <Notice tone="success">Unit executive position removed. The member remains in the unit.</Notice> : null}
      {exco ? <Notice tone="success">Announcement executive appointed. Their access is limited to this unit&apos;s announcements.</Notice> : null}
      {excoRemoved ? <Notice tone="success">Announcement executive access removed.</Notice> : null}
      <AttendanceKpi kpi={aggregateAttendanceKpis(attendance.values())} label="Unit attendance consistency" />

      {canManage ? (
        <Card
          title="Unit configuration"
          description="These values are configurable records. Changing them does not create a new unit or duplicate the Unit Head identity."
          action={
            <EntityFormDialog
              triggerLabel="Edit unit"
              triggerIcon="pencil"
              triggerVariant="secondary"
              title={`Edit ${unit.name}`}
              description="Update the unit name, head designation, alias and active state."
              action={updateUnitAction}
              submitLabel="Save unit"
              pendingLabel="Saving…"
              size="lg"
            >
              <input type="hidden" name="unitId" value={unit.id} />
              <FormGrid>
                <FormField label="Name" required>
                  <input name="name" required defaultValue={unit.name} className="field" />
                </FormField>
                <FormField label="Head designation" required>
                  <input name="headDesignation" required defaultValue={unit.headDesignation} className="field" />
                </FormField>
                <FormField label="Alias">
                  <input name="alias" defaultValue={unit.alias ?? ""} className="field" />
                </FormField>
                <FormField label="Description">
                  <input name="description" defaultValue={unit.description ?? ""} className="field" />
                </FormField>
                <label className="flex items-center gap-2 text-sm text-[var(--app-text-secondary)] sm:col-span-2">
                  <input name="isActive" type="checkbox" defaultChecked={unit.isActive} /> Active
                </label>
              </FormGrid>
            </EntityFormDialog>
          }
        >
          <dl className="grid gap-3 text-xs sm:grid-cols-2">
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Name</dt><dd className="mt-0.5 font-medium text-[var(--app-text)]">{unit.name}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Head designation</dt><dd className="mt-0.5 font-medium text-[var(--app-text)]">{unit.headDesignation}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Alias</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{unit.alias || "—"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Description</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{unit.description || "—"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Status</dt><dd className="mt-1"><StatusBadge status={unit.isActive ? "ACTIVE" : "ARCHIVED"} /></dd></div>
          </dl>
        </Card>
      ) : null}

      <Card
        title="Unit Head"
        description="The Unit Head receives scoped administrative access to this unit only. Other unit executives receive no administrative access."
      >
        {(() => {
          const head = activeMemberships.find((membership) => membership.role === "HEAD");
          return (
            <div className="app-assignment-list">
              <div className="app-assignment-row">
                <div className="app-assignment-person">
                  <p className="app-assignment-name">{head?.user.name ?? "Vacant"}</p>
                  <p className="app-assignment-meta">
                    {head
                      ? [head.user.academicLevel ? `${head.user.academicLevel}L` : null, head.user.gender ? head.user.gender.toLowerCase() : null]
                          .filter(Boolean)
                          .join(" · ") || "No profile details"
                      : "No holder"}
                  </p>
                </div>
                <span className="app-assignment-position"><span className="app-position-badge">{unit.headDesignation}</span></span>
                <span className="app-assignment-meta">{unit.campus.key}</span>
                {canManage ? (
                  <div className="app-assignment-actions">
                    <RowActionMenu label={`Manage ${unit.headDesignation}`}>
                      <CrudDialogTrigger
                        className="app-menu-item app-menu-positive w-full justify-start"
                        icon="check"
                        dialog={{
                          kind: "form",
                          title: head ? "Replace Unit Head" : "Set Unit Head",
                          description: `Assign the ${unit.headDesignation} for ${unit.name}. The Unit Head receives scoped administrative access to this unit only.`,
                          action: assignUnitHeadAction,
                          submitLabel: head ? "Replace Unit Head" : "Set Unit Head",
                          pendingLabel: "Assigning…",
                          size: "lg",
                          content: (
                            <>
                              <input type="hidden" name="unitId" value={unit.id} />
                              <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                              {head ? <input type="hidden" name="replace" value="1" /> : null}
                              <FormGrid cols={1}>
                                <div>
                                  <MemberCombobox members={pickerMembers.filter((member) => member.id !== head?.user.id)} label={head ? "Replacement Unit Head" : "Unit Head"} placeholder="Search member" required />
                                </div>
                              </FormGrid>
                            </>
                          ),
                        }}
                      >
                        {head ? "Replace Unit Head" : "Set Unit Head"}
                      </CrudDialogTrigger>
                      {head ? (
                        <>
                          <RowActionSeparator />
                          <form action={removeUnitHeadAction} data-row-menu-keep-open>
                            <input type="hidden" name="unitId" value={unit.id} />
                            <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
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
                  </div>
                ) : null}
              </div>
            </div>
          );
        })()}
      </Card>

      <Card
        title="Unit executives"
        description="Official positions within this unit. Unit executives are classified as Unit Excos, keep their actual position title, and receive no administrative access. Unit Head positions are derived from the unit configuration."
        action={canManage && activeMemberships.some((membership) => membership.role !== "HEAD") ? (
          <CrudDialogTrigger
            className="btn-secondary text-xs"
            icon="plus"
            dialog={{
              kind: "form",
              title: "Assign unit executive",
              description: "Add a unit executive designation. Unit executives receive no administrative access.",
              action: assignUnitExecutiveAction,
              submitLabel: "Assign executive",
              pendingLabel: "Assigning…",
              size: "lg",
              content: (
                <>
                  <input type="hidden" name="unitId" value={unit.id} />
                  <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                  <FormGrid cols={1}>
                    <div>
                      <MemberCombobox members={memberPickerMembers} label="Active unit member" placeholder="Search active unit member" required />
                    </div>
                    <FormField label="Official position" required>
                      <input name="positionTitle" required placeholder="e.g. Assistant Prayer Cord" className="field" />
                    </FormField>
                  </FormGrid>
                </>
              ),
            }}
          >
            Assign executive
          </CrudDialogTrigger>
        ) : null}
      >
        {activeMemberships.filter((membership) => membership.role === "EXECUTIVE").length === 0 ? (
          <EmptyState message="No unit executives yet." />
        ) : (
          <ul className="app-assignment-list text-sm">
            {activeMemberships.filter((membership) => membership.role === "EXECUTIVE").map((membership) => (
              <li key={membership.id} className="app-assignment-row">
                <div className="app-assignment-person">
                  <p className="app-assignment-name">{membership.user.name}</p>
                  <p className="app-assignment-meta">Unit Exco · {membership.user.academicLevel ? `${membership.user.academicLevel}L` : "Level not set"}</p>
                </div>
                <span className="app-assignment-position"><span className="app-position-badge">{membership.positionTitle || "Unit Executive"}</span></span>
                <span className="app-assignment-meta">{unit.campus.key}</span>
                {canManage ? (
                  <div className="app-assignment-actions">
                    <RowActionMenu label={`Actions for ${membership.user.name}`}>
                      <form action={assignUnitExecutiveAction} className="space-y-2 p-1.5">
                        <input type="hidden" name="unitId" value={unit.id} />
                        <input type="hidden" name="userId" value={membership.user.id} />
                        <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                        <label className="field-label text-xs">
                          Official position
                          <input name="positionTitle" required defaultValue={membership.positionTitle ?? ""} className="field mt-1" />
                        </label>
                        <PendingButton label="Save position" pendingLabel="Saving…" variant="plain" className="app-menu-item w-full justify-start">
                          <Icon name="check" className="h-4 w-4" /> Save position
                        </PendingButton>
                      </form>
                      <RowActionSeparator />
                      <form action={removeUnitExecutiveAction} data-row-menu-keep-open>
                        <input type="hidden" name="unitId" value={unit.id} />
                        <input type="hidden" name="userId" value={membership.user.id} />
                        <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                        <ConfirmSubmit
                          label="Remove executive position"
                          pendingLabel="Removing…"
                          confirmLabel="Remove position"
                          title="Remove this executive position?"
                          description={`${membership.user.name} will remain a unit member but lose the ${membership.positionTitle || "executive"} position.`}
                          className="app-menu-item app-menu-danger w-full justify-start"
                          icon="trash"
                        />
                      </form>
                    </RowActionMenu>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Pending applications (${unit.applications.length})`}>
        {unit.applications.length === 0 ? <EmptyState message="No pending applications." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[620px]">
              <thead><tr><th>Applicant</th><th>Note</th><th>Applied</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
              <tbody>
                {unit.applications.map((application) => (
                  <ClickableTableRow key={application.id} href={`${base}/members/${application.userId}`}>

                    <td className="max-w-[15rem]"><Link href={`${base}/members/${application.userId}`} className="block truncate font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">{application.user.name}</Link></td>
                    <td className="max-w-[20rem]"><span className="block truncate text-[var(--app-text-muted)]" title={application.note ?? ""}>{application.note ?? "—"}</span></td>
                    <td className="whitespace-nowrap text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                  <td className="app-action-cell">
                      {canDecide ? (
                        <RowActionMenu label={`Actions for ${application.user.name} unit application`}>
                          <RowActionGroupLabel>Decision</RowActionGroupLabel>
                          <form action={decideUnitApplicationAction} className="p-1">
                            <input type="hidden" name="applicationId" value={application.id} />
                            <input type="hidden" name="decision" value="APPROVED" />
                            <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                            <PendingButton label="Approve" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                              <Icon name="check" className="h-4 w-4" /> Approve
                            </PendingButton>
                          </form>
                          <RowActionSeparator />
                          <form action={decideUnitApplicationAction} className="p-1">
                            <input type="hidden" name="applicationId" value={application.id} />
                            <input type="hidden" name="decision" value="REJECTED" />
                            <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                            <PendingButton label="Reject" pendingLabel="Rejecting…" variant="plain" className="app-menu-item app-menu-danger w-full justify-start">
                              <Icon name="close" className="h-4 w-4" /> Reject
                            </PendingButton>
                          </form>
                        </RowActionMenu>
                      ) : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}
                    </td>
                    </ClickableTableRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title={`Members (${activeMemberships.length})`}>
        <div className="app-table-wrap">
          <table className="app-table min-w-[760px]">
            <thead><tr><th>Member</th><th>Role</th><th>Attendance</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
            <tbody>
              {activeMemberships.map((membership) => (
                <ClickableTableRow key={membership.id} href={`${base}/members/${membership.user.id}`}>

                  <td className="max-w-[18rem]"><MemberReference href={`${base}/members/${membership.user.id}`} name={membership.user.name} photoUrl={membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null} meta={membership.user.academicLevel ? `${membership.user.academicLevel}L` : null} /></td>
                  <td>{membership.role === "HEAD" ? "Head" : membership.role === "EXECUTIVE" ? membership.positionTitle || "Unit Executive" : "Member"}</td>
                  <td><AttendanceKpi kpi={attendance.get(membership.user.id) ?? EMPTY_ATTENDANCE_KPI} compact /></td>
                <td className="app-action-cell">
                    <RowActionMenu label={`Actions for ${membership.user.name}`}>
                      <RowActionLink href={`${base}/members/${membership.user.id}`} icon="eye">View member</RowActionLink>
                      {canManage && membership.role !== "HEAD" ? (
                        <>
                          <RowActionSeparator />
                          <form action={setMembershipStatusAction} data-row-menu-keep-open>
                            <input type="hidden" name="kind" value="unit" />
                            <input type="hidden" name="membershipId" value={membership.id} />
                            <input type="hidden" name="status" value="REMOVED" />
                            <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                            <ConfirmSubmit
                              label="Remove member"
                              pendingLabel="Removing…"
                              confirmLabel="Remove member"
                              title="Remove this member from the unit?"
                              description={`${membership.user.name} will lose active membership in ${unit.name}. Historical membership records are retained.`}
                              className="app-menu-item app-menu-danger w-full justify-start"
                              icon="trash"
                            />
                          </form>
                        </>
                      ) : null}
                    </RowActionMenu>
                  </td>
                    </ClickableTableRow>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {formerMemberships.length > 0 ? (
        <Card title={`Former and suspended members (${formerMemberships.length})`} description="Historical memberships are retained. Restore a member only when their membership should become active again.">
          <div className="app-table-wrap">
            <table className="app-table min-w-[720px]">
              <thead><tr><th>Member</th><th>Status</th><th>Last role</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
              <tbody>
                {formerMemberships.map((membership) => (
                  <ClickableTableRow key={membership.id} href={`${base}/members/${membership.user.id}`}>

                    <td><MemberReference href={`${base}/members/${membership.user.id}`} name={membership.user.name} photoUrl={membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null} /></td>
                    <td><StatusBadge status={membership.status} /></td>
                    <td className="text-xs text-[var(--app-text-muted)]">{membership.role === "HEAD" ? "Head" : membership.role === "EXECUTIVE" ? membership.positionTitle || "Unit Executive" : "Member"}</td>
                  <td className="app-action-cell">
                      {canManage ? (
                        <RowActionMenu label={`Actions for ${membership.user.name}`}>
                          <form action={setMembershipStatusAction} data-row-menu-keep-open>
                            <input type="hidden" name="kind" value="unit" />
                            <input type="hidden" name="membershipId" value={membership.id} />
                            <input type="hidden" name="status" value="ACTIVE" />
                            <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                            <ConfirmSubmit
                              label="Restore membership"
                              pendingLabel="Restoring…"
                              confirmLabel="Restore membership"
                              title="Restore this unit membership?"
                              description={`${membership.user.name} will become an active member of ${unit.name} again.`}
                              className="app-menu-item app-menu-positive w-full justify-start"
                              icon="check"
                            />
                          </form>
                        </RowActionMenu>
                      ) : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}
                    </td>
                    </ClickableTableRow>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : null}

      {canManage ? (
        <Card
          title="Announcement executives"
          description="Announcement-only administration. They can create, update and delete announcements for this unit; they receive no member, program, attendance or other administrative access."
          action={excoCandidates.length > 0 ? (
            <RowActionMenu label="Appoint announcement executive">
              <form action={appointUnitAnnouncementExcoAction} className="space-y-2 p-1.5">
                <input type="hidden" name="unitId" value={unit.id} />
                <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                <MemberCombobox members={excoPickerMembers} label="Active unit member" placeholder="Search active unit member" required />
                <input name="reason" placeholder="Optional note" className="field text-xs" />
                <PendingButton label="Appoint executive" pendingLabel="Appointing…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                  <Icon name="check" className="h-4 w-4" /> Appoint executive
                </PendingButton>
              </form>
            </RowActionMenu>
          ) : null}
        >
          {announcementExcos.length > 0 ? (
            <ul className="app-assignment-list text-sm">
              {announcementExcos.map((assignment) => (
                <li key={assignment.id} className="app-assignment-row">
                  <div className="app-assignment-person">
                    <p className="app-assignment-name">{assignment.user.name}</p>
                    <p className="app-assignment-meta">Unit Executive · announcements only</p>
                  </div>
                  <span className="app-assignment-position"><span className="app-position-badge">Announcement executive</span></span>
                  <div className="app-assignment-actions">
                    <RowActionMenu label={`Manage ${assignment.user.name} announcement access`}>
                      <div data-row-menu-keep-open>
                        <form action={revokeAnnouncementExcoAction}>
                          <input type="hidden" name="assignmentId" value={assignment.id} />
                          <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                          <ConfirmSubmit
                            label="Remove access"
                            pendingLabel="Removing…"
                            confirmLabel="Remove announcement access"
                            title="Remove this announcement executive?"
                            description={`${assignment.user.name} will no longer create, update or delete ${unit.name} announcements.`}
                            className="app-menu-item app-menu-danger w-full justify-start"
                            icon="trash"
                          />
                        </form>
                      </div>
                    </RowActionMenu>
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-[var(--app-text-muted)]">No announcement executives appointed yet.</p>
          )}
          {excoCandidates.length === 0 ? (
            <p className="mt-3 text-xs text-[var(--app-text-muted)]">Every eligible active member already holds this appointment.</p>
          ) : null}
        </Card>
      ) : null}
    </div>
  );
}
