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
  addFamilyMemberAction,
  appointFamilyAnnouncementExcoAction,
  assignFamilyExecutiveAction,
  assignFamilyHeadAction,
  decideFamilyApplicationAction,
  reassignFamilyAction,
  removeFamilyExecutiveAction,
  removeFamilyHeadAction,
  revokeAnnouncementExcoAction,
  setMembershipStatusAction,
  updateFamilyAction,
} from "@/app/admin/actions";

export default async function FamilyAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ familyId: string }>;
  searchParams: Promise<{ decided?: string; assigned?: string; reassigned?: string; updated?: string; memberAdded?: string; exco?: string; excoRemoved?: string; executive?: string; executiveRemoved?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { familyId } = await params;
  const { error, exco, excoRemoved, executive, executiveRemoved, updated, memberAdded } = await searchParams;

  const family = await prisma.campusFamily.findUnique({
    where: { id: familyId },
    include: {
      campus: true,
      identity: true,
      headTerms: { where: { endedAt: null }, include: { user: { select: { id: true, name: true } } } },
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
  if (!family) notFound();
  const allowed =
    can(actor, "families:manage", { familyId: family.id }) ||
    can(actor, "families:manage", { campusId: family.campusId }) ||
    can(actor, "system:manage");
  if (!allowed) return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have access to this family.</p>;

  const activeMemberships = family.memberships.filter((membership) => membership.status === "ACTIVE");
  const formerMemberships = family.memberships.filter((membership) => membership.status !== "ACTIVE");
  const activeMemberIds = new Set(activeMemberships.map((membership) => membership.userId));
  const candidates = await prisma.user.findMany({
    where: { campusId: family.campusId, academicLevel: family.academicLevel, status: "ACTIVE" },
    select: {
      id: true,
      name: true,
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
  const otherFamilies = await prisma.campusFamily.findMany({
    where: { campusId: family.campusId, id: { not: family.id }, isActive: true },
    include: { identity: true },
    orderBy: { academicLevel: "asc" },
  });
  const canDecide = can(actor, "families:membership.decide", { familyId: family.id }) || can(actor, "families:membership.decide", { campusId: family.campusId });
  const canManage = can(actor, "families:manage", { familyId: family.id }) || can(actor, "families:manage", { campusId: family.campusId });
  const canReassign = can(actor, "families:reassign", { familyId: family.id }) || can(actor, "families:reassign", { campusId: family.campusId });
  const now = new Date();
  const announcementExcos = await prisma.roleAssignment.findMany({
    where: {
      familyId: family.id,
      role: { key: "FAMILY_ANNOUNCEMENTS_EXECUTIVE" },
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
    campusKey: family.campus.key,
    academicLevel: family.academicLevel,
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
      campusKey: family.campus.key,
      academicLevel: family.academicLevel,
      department: membership.user.department,
      photoUrl: membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null,
      positions: [],
    }));
  const addCandidates = pickerMembers.filter((member) => !activeMemberIds.has(member.id));
  const attendance = await getAttendanceKpis(activeMemberships.map((membership) => membership.user.id), { campusId: family.campusId, familyId: family.id });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Family administration"
        title={`${family.identity.name} Family`}
        description={`${campusShortName(family.campus.name)} · ${family.academicLevel}L forum${family.academicLevel === "500" ? " · FYB Cord is held by the Family LC" : ""}`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {canManage && addCandidates.length > 0 ? (
              <EntityFormDialog
                triggerLabel="Add member"
                triggerIcon="plus"
                triggerVariant="primary"
                title="Add an existing member"
                description="Add a member directly to this forum. The member must match the forum's academic level and campus."
                action={addFamilyMemberAction}
                submitLabel="Add member"
                pendingLabel="Adding…"
                size="md"
              >
                <input type="hidden" name="familyId" value={family.id} />
                <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                <MemberCombobox members={addCandidates} label="Member" placeholder="Search member by name" required />
              </EntityFormDialog>
            ) : null}
            <StatusBadge status={family.isActive ? "ACTIVE" : "ARCHIVED"} />
          </div>
        }
      />
      {updated ? <Notice tone="success">Forum record updated.</Notice> : null}
      {memberAdded ? <Notice tone="success">Member added to the forum.</Notice> : null}
      {error ? (
        <Notice tone="error">
          {POSITION_ERROR_LABELS[error] ?? `That family change could not be completed (${error}).`}
        </Notice>
      ) : null}
      {executive ? <Notice tone="success">Family executive position saved. It is a designation only and grants no administrative access.</Notice> : null}
      {executiveRemoved ? <Notice tone="success">Family executive position removed. The member remains in the family.</Notice> : null}
      {exco ? <Notice tone="success">Announcement executive appointed. Their access is limited to this family&apos;s announcements.</Notice> : null}
      {excoRemoved ? <Notice tone="success">Announcement executive access removed.</Notice> : null}
      <AttendanceKpi kpi={aggregateAttendanceKpis(attendance.values())} label="Forum attendance consistency" />
      {canManage ? (
        <Card
          title="Family configuration"
          description="Family identity follows its student forum. Update the description or active state; do not create a second identity."
          action={
            <EntityFormDialog
              triggerLabel="Edit forum"
              triggerIcon="pencil"
              triggerVariant="secondary"
              title={`Edit ${family.identity.name}`}
              description="Update the forum description or archive/restore it without creating a second family identity."
              action={updateFamilyAction}
              submitLabel="Save forum"
              pendingLabel="Saving…"
              size="lg"
            >
              <input type="hidden" name="familyId" value={family.id} />
              <FormGrid cols={1}>
                <FormField label="Description">
                  <input name="description" defaultValue={family.description ?? ""} className="field" />
                </FormField>
                <label className="flex items-center gap-2 text-sm text-[var(--app-text-secondary)]">
                  <input name="isActive" type="checkbox" defaultChecked={family.isActive} /> Active
                </label>
              </FormGrid>
            </EntityFormDialog>
          }
        >
          <dl className="grid gap-3 text-xs sm:grid-cols-2">
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Forum</dt><dd className="mt-0.5 font-medium text-[var(--app-text)]">{family.identity.name} · {family.academicLevel}L</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Campus</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{campusShortName(family.campus.name)}</dd></div>
            <div className="sm:col-span-2"><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Description</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{family.description || "—"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Status</dt><dd className="mt-1"><StatusBadge status={family.isActive ? "ACTIVE" : "ARCHIVED"} /></dd></div>
          </dl>
        </Card>
      ) : null}

      <Card
        title="Family LC"
        description={family.academicLevel === "500" ? "The 500L Family LC also holds the FYB Cord designation on this same person and appointment." : "The Family LC receives scoped administrative access to this family only."}
      >
        {(() => {
          const head = family.headTerms[0];
          return (
            <div className="app-assignment-list">
              <div className="app-assignment-row">
                <div className="app-assignment-person">
                  <p className="app-assignment-name">{head?.user.name ?? "Vacant"}</p>
                  <p className="app-assignment-meta">
                    {head
                      ? `${family.academicLevel}L${family.academicLevel === "500" ? " · FYB Cord" : ""}`
                      : "No holder"}
                  </p>
                </div>
                <span className="app-assignment-position"><span className="app-position-badge">{family.academicLevel}L Cord</span></span>
                <span className="app-assignment-meta">{family.campus.key}</span>
                {canManage ? (
                  <div className="app-assignment-actions">
                    <RowActionMenu label={`Manage ${family.identity.name} Family LC`}>
                      <CrudDialogTrigger
                        className="app-menu-item app-menu-positive w-full justify-start"
                        icon="check"
                        dialog={{
                          kind: "form",
                          title: head ? "Replace Family LC" : "Set Family LC",
                          description: `Assign the Family LC for ${family.identity.name}. The Family LC receives scoped administrative access to this family only.`,
                          action: assignFamilyHeadAction,
                          submitLabel: head ? "Replace Family LC" : "Set Family LC",
                          pendingLabel: "Assigning…",
                          size: "lg",
                          content: (
                            <>
                              <input type="hidden" name="familyId" value={family.id} />
                              <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                              {head ? <input type="hidden" name="replace" value="1" /> : null}
                              <FormGrid cols={1}>
                                <div>
                                  <MemberCombobox members={pickerMembers.filter((member) => member.id !== head?.user.id)} label={head ? "Replacement Family LC" : "Family LC"} placeholder="Search member in this level" required />
                                </div>
                              </FormGrid>
                            </>
                          ),
                        }}
                      >
                        {head ? "Replace Family LC" : "Set Family LC"}
                      </CrudDialogTrigger>
                      {head ? (
                        <>
                          <RowActionSeparator />
                          <form action={removeFamilyHeadAction} data-row-menu-keep-open>
                            <input type="hidden" name="familyId" value={family.id} />
                            <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                            <ConfirmSubmit
                              label="End Family LC appointment"
                              pendingLabel="Ending…"
                              confirmLabel="End appointment"
                              title="End this Family LC appointment?"
                              description={`${head.user.name} will remain a forum member but lose the Family LC designation and administrative access.`}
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
        title="Family executives"
        description="Official positions within this family. Family executives are classified as Family Excos, keep their actual position title, and receive no administrative access. Family LC positions are derived from the family level."
        action={canManage && activeMemberships.some((membership) => membership.role !== "HEAD") ? (
          <CrudDialogTrigger
            className="btn-secondary text-xs"
            icon="plus"
            dialog={{
              kind: "form",
              title: "Assign family executive",
              description: "Add a family executive designation. Family executives receive no administrative access.",
              action: assignFamilyExecutiveAction,
              submitLabel: "Assign executive",
              pendingLabel: "Assigning…",
              size: "lg",
              content: (
                <>
                  <input type="hidden" name="familyId" value={family.id} />
                  <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                  <FormGrid cols={1}>
                    <div>
                      <MemberCombobox members={memberPickerMembers} label="Active family member" placeholder="Search active family member" required />
                    </div>
                    <FormField label="Official position" required>
                      <input name="positionTitle" required placeholder="e.g. Family Prayer Coordinator" className="field" />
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
          <EmptyState message="No family executives yet." />
        ) : (
          <ul className="app-assignment-list text-sm">
            {activeMemberships.filter((membership) => membership.role === "EXECUTIVE").map((membership) => (
              <li key={membership.id} className="app-assignment-row">
                <div className="app-assignment-person">
                  <p className="app-assignment-name">{membership.user.name}</p>
                  <p className="app-assignment-meta">Family Exco · {family.academicLevel}L</p>
                </div>
                <span className="app-assignment-position"><span className="app-position-badge">{membership.positionTitle || "Family Executive"}</span></span>
                <span className="app-assignment-meta">{family.campus.key}</span>
                {canManage ? (
                  <div className="app-assignment-actions">
                    <RowActionMenu label={`Actions for ${membership.user.name}`}>
                      <form action={assignFamilyExecutiveAction} className="space-y-2 p-1.5">
                        <input type="hidden" name="familyId" value={family.id} />
                        <input type="hidden" name="userId" value={membership.user.id} />
                        <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                        <label className="field-label text-xs">
                          Official position
                          <input name="positionTitle" required defaultValue={membership.positionTitle ?? ""} className="field mt-1" />
                        </label>
                        <PendingButton label="Save position" pendingLabel="Saving…" variant="plain" className="app-menu-item w-full justify-start">
                          <Icon name="check" className="h-4 w-4" /> Save position
                        </PendingButton>
                      </form>
                      <RowActionSeparator />
                      <form action={removeFamilyExecutiveAction} data-row-menu-keep-open>
                        <input type="hidden" name="familyId" value={family.id} />
                        <input type="hidden" name="userId" value={membership.user.id} />
                        <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                        <ConfirmSubmit
                          label="Remove executive position"
                          pendingLabel="Removing…"
                          confirmLabel="Remove position"
                          title="Remove this executive position?"
                          description={`${membership.user.name} will remain a family member but lose the ${membership.positionTitle || "executive"} position.`}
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

      <Card title={`Pending applications (${family.applications.length})`}>
        {family.applications.length === 0 ? <EmptyState message="No pending applications." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[620px]">
              <thead><tr><th>Applicant</th><th>Note</th><th>Applied</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
              <tbody>
                {family.applications.map((application) => (
                  <ClickableTableRow key={application.id} href={`${base}/members/${application.userId}`}>

                    <td className="max-w-[15rem]"><Link href={`${base}/members/${application.userId}`} className="block truncate font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">{application.user.name}</Link></td>
                    <td className="max-w-[20rem]"><span className="block truncate text-[var(--app-text-muted)]" title={application.note ?? ""}>{application.note ?? "—"}</span></td>
                    <td className="whitespace-nowrap text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                  <td className="app-action-cell">
                      {canDecide ? (
                        <RowActionMenu label={`Actions for ${application.user.name} family application`}>
                          <RowActionGroupLabel>Decision</RowActionGroupLabel>
                          <form action={decideFamilyApplicationAction} className="p-1">
                            <input type="hidden" name="applicationId" value={application.id} />
                            <input type="hidden" name="decision" value="APPROVED" />
                            <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                            <PendingButton label="Approve" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                              <Icon name="check" className="h-4 w-4" /> Approve
                            </PendingButton>
                          </form>
                          <RowActionSeparator />
                          <form action={decideFamilyApplicationAction} className="p-1">
                            <input type="hidden" name="applicationId" value={application.id} />
                            <input type="hidden" name="decision" value="REJECTED" />
                            <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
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
                  <td>{membership.role === "HEAD" ? `${family.academicLevel}L Cord` : membership.role === "EXECUTIVE" ? membership.positionTitle || "Family Executive" : "Member"}</td>
                  <td><AttendanceKpi kpi={attendance.get(membership.user.id) ?? EMPTY_ATTENDANCE_KPI} compact /></td>
                <td className="app-action-cell">
                    <RowActionMenu label={`Actions for ${membership.user.name}`}>
                      <RowActionLink href={`${base}/members/${membership.user.id}`} icon="eye">View member</RowActionLink>
                      {canManage && membership.role !== "HEAD" ? (
                        <>
                          <RowActionSeparator />
                          <form action={setMembershipStatusAction} data-row-menu-keep-open>
                            <input type="hidden" name="kind" value="family" />
                            <input type="hidden" name="membershipId" value={membership.id} />
                            <input type="hidden" name="status" value="REMOVED" />
                            <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                            <ConfirmSubmit
                              label="Remove member"
                              pendingLabel="Removing…"
                              confirmLabel="Remove member"
                              title="Remove this member from the family?"
                              description={`${membership.user.name} will lose active membership in ${family.identity.name}. Historical membership records are retained.`}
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
        <Card title={`Former and suspended members (${formerMemberships.length})`} description="Historical memberships are retained. Restore a member only when their forum membership should become active again.">
          <div className="app-table-wrap">
            <table className="app-table min-w-[720px]">
              <thead><tr><th>Member</th><th>Status</th><th>Last role</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
              <tbody>
                {formerMemberships.map((membership) => (
                  <ClickableTableRow key={membership.id} href={`${base}/members/${membership.user.id}`}>

                    <td><MemberReference href={`${base}/members/${membership.user.id}`} name={membership.user.name} photoUrl={membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null} /></td>
                    <td><StatusBadge status={membership.status} /></td>
                    <td className="text-xs text-[var(--app-text-muted)]">{membership.role === "HEAD" ? `${family.academicLevel}L Cord` : membership.role === "EXECUTIVE" ? membership.positionTitle || "Family Executive" : "Member"}</td>
                  <td className="app-action-cell">
                      {canManage ? (
                        <RowActionMenu label={`Actions for ${membership.user.name}`}>
                          <form action={setMembershipStatusAction} data-row-menu-keep-open>
                            <input type="hidden" name="kind" value="family" />
                            <input type="hidden" name="membershipId" value={membership.id} />
                            <input type="hidden" name="status" value="ACTIVE" />
                            <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                            <ConfirmSubmit
                              label="Restore membership"
                              pendingLabel="Restoring…"
                              confirmLabel="Restore membership"
                              title="Restore this forum membership?"
                              description={`${membership.user.name} will become an active member of ${family.identity.name} again.`}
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
          description="Announcement-only administration for this family. They receive no member, program, attendance or other administrative access."
          action={excoCandidates.length > 0 ? (
            <RowActionMenu label="Appoint announcement executive">
              <form action={appointFamilyAnnouncementExcoAction} className="space-y-2 p-1.5">
                <input type="hidden" name="familyId" value={family.id} />
                <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                <MemberCombobox members={excoPickerMembers} label="Active family member" placeholder="Search active family member" required />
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
                    <p className="app-assignment-meta">Family Executive · announcements only</p>
                  </div>
                  <span className="app-assignment-position"><span className="app-position-badge">Announcement executive</span></span>
                  <div className="app-assignment-actions">
                    <RowActionMenu label={`Manage ${assignment.user.name} announcement access`}>
                      <div data-row-menu-keep-open>
                        <form action={revokeAnnouncementExcoAction}>
                          <input type="hidden" name="assignmentId" value={assignment.id} />
                          <input type="hidden" name="returnTo" value={`${base}/families/${family.id}`} />
                          <ConfirmSubmit
                            label="Remove access"
                            pendingLabel="Removing…"
                            confirmLabel="Remove announcement access"
                            title="Remove this announcement executive?"
                            description={`${assignment.user.name} will no longer create, update or delete ${family.identity.name} Family announcements.`}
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

      {canReassign ? (
        <Card
          title="Reassign a member to another family"
          description="Family reassignment is an authorized administrative process. Forum match and campus scope are enforced."
          action={
            <EntityFormDialog
              triggerLabel="Reassign member"
              triggerIcon="arrowRight"
              triggerVariant="secondary"
              title="Reassign a member"
              description="Move a member to another forum within the same academic level and campus scope."
              action={reassignFamilyAction}
              submitLabel="Reassign"
              pendingLabel="Reassigning…"
              size="lg"
            >
              <FormGrid cols={1}>
                <FormField label="Member" required>
                  <select name="userId" required className="field">
                    <option value="">Select member</option>
                    {family.memberships.map((membership) => <option key={membership.user.id} value={membership.user.id}>{membership.user.name}</option>)}
                  </select>
                </FormField>
                <FormField label="Target family" required>
                  <select name="familyId" required className="field">
                    <option value="">Target family</option>
                    {otherFamilies.map((target) => <option key={target.id} value={target.id}>{target.identity.name} ({target.academicLevel}L)</option>)}
                  </select>
                </FormField>
                <FormField label="Reason" required>
                  <input name="reason" required placeholder="Why is this reassignment needed?" className="field" />
                </FormField>
              </FormGrid>
            </EntityFormDialog>
          }
        >
          <p className="text-xs leading-5 text-[var(--app-text-muted)]">Reassignment changes the member&apos;s current forum while preserving their historical membership and audit trail.</p>
        </Card>
      ) : null}
    </div>
  );
}
