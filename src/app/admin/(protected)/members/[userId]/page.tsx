import Link from "next/link";
import { notFound } from "next/navigation";
import {
  assignAdministrativePositionAction,
  deleteMemberAction,
  removeAssistantCordAction,
  revokeAdministrativeAssignmentAction,
  setAccountStatusAction,
  transferMemberCampusAction,
} from "@/app/admin/actions";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { can, canManageAdministrativeAssignments, canManageMember, canReadMember } from "@/lib/rbac/authorize";
import { Card, Notice, StatusBadge } from "@/components/ui";
import { MemberKpiOverview, MemberProfileDetails, MemberProfileHero, type MemberProfileData } from "@/components/members/MemberProfile";
import { memberClassifications, memberPositions } from "@/modules/members/member-positions";
import { displayUserTag } from "@/lib/rbac/tag-display";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { birthdayMatchesDate, todayInLagos } from "@/modules/birthdays/birthday.rules";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { EntityFormDialog } from "@/components/crud/EntityFormDialog";
import { FormField, FormGrid } from "@/components/crud/FormField";
import { RowActionMenu } from "@/components/RowActionMenu";
import {
  listAssignablePositions,
  listAssignmentHistory,
  listMemberAdministrativeAssignments,
} from "@/modules/administration/administrative-assignments.service";
import { listActiveAssistantCordAssignments } from "@/modules/positions/position-assignments.service";

const ERROR_LABELS: Record<string, string> = {
  FORBIDDEN: "You do not have authority to change this member's administrative privileges.",
  INACTIVE_MEMBER: "Administrative positions can only be assigned to an active member account.",
  SELF_ASSIGN_FORBIDDEN: "You cannot grant yourself an additional administrative position.",
  SELF_REVOKE_FORBIDDEN: "You cannot remove your own administrative position.",
  ASSIGNMENT_FORBIDDEN: "That appointment requires campus President, Vice President or Super Administrator authority.",
  FORUM_MISMATCH: "That family is not the member's current academic forum.",
  CAMPUS_MISMATCH: "The member and the position must belong to the same campus.",
  INVALID_POSITION: "Select a valid administrative position.",
  POSITION_NOT_FOUND: "That position no longer exists.",
  UNIT_NOT_FOUND: "That unit no longer exists.",
  FAMILY_NOT_FOUND: "That family no longer exists.",
  ALREADY_INACTIVE: "That administrative assignment is already inactive.",
  ROLE_NOT_REVOCABLE_HERE: "That assignment cannot be removed from this page.",
  POSITION_OCCUPIED: "That position already has an active holder. End the current appointment before assigning another person.",
  MAIN_HOUSE_LIMIT: "This member already holds a Main House position. End the existing Main House appointment before assigning another.",
  MAIN_HOUSE_UNIT_CONFLICT: "A Main House Executive cannot hold a Unit Head or Unit Executive position. End the conflicting appointment first.",
  UNIT_LIMIT: "This member already holds a Unit Head or Unit Executive position. A member can hold only one Unit position at a time.",
  FORUM_HEAD_LIMIT: "This member is already a Forum / Family Head. End that appointment before assigning another Forum Head position.",
  GENDER_MISMATCH: "This Assistant Cord position is restricted to the matching gender.",
  NOT_FOUND: "That member no longer exists.",
  INVALID_CAMPUS: "Select a valid campus.",
};

function formatDate(value: Date | null | undefined): string {
  return value ? new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(value) : "—";
}

export default async function MemberAdministrationPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ assigned?: string; revoked?: string; transferred?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) notFound();
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { userId } = await params;
  const query = await searchParams;

  const member = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      campus: { select: { key: true, name: true } },
      unitMemberships: {
        where: { status: "ACTIVE" },
        include: { unit: { select: { name: true } } },
      },
      familyMemberships: {
        where: { status: "ACTIVE" },
        include: { family: { include: { identity: true } } },
      },
      familyHeadTerms: {
        where: { endedAt: null },
        include: { family: { include: { identity: true } } },
      },
      leadershipAssignments: {
        where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
        include: { position: { select: { key: true, title: true } } },
      },
      executiveAssignments: {
        where: {
          status: "ACTIVE",
          category: { in: ["ASSISTANT_BROTHERS_CORD", "ASSISTANT_SISTERS_CORD"] },
        },
        select: { category: true, title: true, status: true },
      },
      dcgMemberships: {
        where: { status: "ACTIVE" },
        include: { dcgGroup: { select: { name: true, locationName: true } } },
      },
      tags: {
        where: { effectiveUntil: null },
        include: {
          tag: true,
          campus: { select: { key: true } },
          unit: { select: { name: true, headDesignation: true } },
          family: { select: { academicLevel: true, identity: { select: { name: true } } } },
        },
      },
    },
  });
  if (!member || !member.campusId) notFound();
  if (!canReadMember(actor, { ...member, unitIds: member.unitMemberships.map((m) => m.unitId), familyIds: member.familyMemberships.map((m) => m.familyId) })) notFound();

  const canReadContact = canReadMember(actor, { ...member, unitIds: member.unitMemberships.map((m) => m.unitId), familyIds: member.familyMemberships.map((m) => m.familyId) }, true) && can(actor, "members:read.contact", { campusId: member.campusId });
  const canManage = canManageMember(actor, member);
  const canManageAssignments = canManageAdministrativeAssignments(actor, member.campusId);
  const canDelete = can(actor, "system:manage", {}) && (actor.isSuperAdmin || actor.id !== member.id);
  const [assignable, assignments, assistantAssignments, history, attendance, campuses] = await Promise.all([
    canManageAssignments ? listAssignablePositions(actor, member.campusId, member.id) : Promise.resolve([]),
    canManageAssignments ? listMemberAdministrativeAssignments(member.id) : Promise.resolve([]),
    canManageAssignments ? listActiveAssistantCordAssignments(member.id) : Promise.resolve([]),
    canManageAssignments ? listAssignmentHistory(member.id) : Promise.resolve([]),
    getAttendanceKpi(member.id, member.campusId ? { campusId: member.campusId } : {}),
    prisma.campus.findMany({ select: { key: true, name: true }, orderBy: { sortOrder: "asc" } }),
  ]);

  const now = new Date();
  const activeAssignments = assignments.filter(
    (assignment) => !assignment.effectiveUntil || assignment.effectiveUntil > now,
  );
  const pastAssignments = assignments.filter(
    (assignment) => assignment.effectiveUntil && assignment.effectiveUntil <= now,
  );
  const isSelf = !actor.isSuperAdmin && actor.id === member.id;
  const birthdayToday = Boolean(
    member.birthdayDay &&
    member.birthdayMonth &&
    (isSelf || member.birthdayVisible) &&
    birthdayMatchesDate({ day: member.birthdayDay, month: member.birthdayMonth }, todayInLagos()),
  );
  const profile: MemberProfileData = {
    id: member.id,
    name: member.name,
    photoFileId: member.photoFileId,
    campusName: member.campus?.name ?? null,
    department: member.department,
    academicLevel: member.academicLevel,
    status: member.status,
    email: canReadContact ? member.email : null,
    phone: canReadContact ? member.phone : null,
    gender: member.gender,
    location: canReadContact ? member.location : null,
    matricNumber: canReadContact ? member.matricNumber : null,
    families: member.familyMemberships.map((membership) => ({
      name: membership.family.identity.name,
      level: membership.family.academicLevel,
    })),
    units: member.unitMemberships.map((membership) => membership.unit.name),
    positions: memberPositions(member),
    classifications: memberClassifications(member),
    dcgGroups: member.dcgMemberships.map((membership) => [membership.dcgGroup.name, membership.dcgGroup.locationName].filter(Boolean).join(" · ")),
    tags: member.tags.map((tag) => displayUserTag(tag)),
    birthdayToday,
  };

  return (
    <div className="space-y-6">
      <div>
        <Link href={`${base}/members`} className="text-xs font-semibold text-[var(--app-link)] hover:underline">
          ← Back to members
        </Link>
      </div>
      <MemberProfileHero
        member={profile}
        showPrivateContact={canReadContact}
        actions={<StatusBadge status={member.status} />}
      />

      {query.error ? (
        <Notice tone="error">{ERROR_LABELS[query.error] ?? "The administrative change could not be completed."}</Notice>
      ) : null}
      {query.transferred ? (
        <Notice tone="success">
          Campus updated on the same member record — no duplicate was created and all memberships, roles and attendance history were kept.
        </Notice>
      ) : null}
      {query.assigned ? <Notice tone="success">Executive position assigned.</Notice> : null}
      {query.revoked ? <Notice tone="success">Executive position removed.</Notice> : null}

      <MemberKpiOverview member={profile} attendance={attendance} />
      <MemberProfileDetails member={profile} showPrivate={canReadContact} />

      {canManageAssignments ? (
      <Card title="Executive and administrative positions">
        <p className="mt-1 text-sm text-[var(--app-text-muted)]">Main House, Unit, Forum and Assistant Cord positions. Only the administrative positions grant server-side access; Assistant Cord positions are designations only.</p>
        {isSelf ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            You cannot grant or remove your own administrative privileges. Another authorized administrator must do it.
          </p>
        ) : null}
        <div className="mt-3 app-assignment-list">
          {activeAssignments.length === 0 ? <p className="py-3 text-sm text-[var(--app-text-muted)]">No active administrative positions.</p> : null}
          {activeAssignments.map((assignment) => (
            <div key={assignment.id} className="app-assignment-row">
              <div className="app-assignment-person">
                <p className="app-assignment-name">{member.name}</p>
                <p className="app-assignment-meta">
                  Since {formatDate(assignment.effectiveFrom)}
                  {assignment.grantedByName ? ` · granted by ${assignment.grantedByName}` : ""}
                </p>
              </div>
              <span className="app-assignment-position">
                <span className="app-position-badge" title={assignment.permissions.join(" · ") || "No permissions"}>
                  {assignment.label}
                </span>
              </span>
              <span className="app-assignment-meta">
                {assignment.campusKey ?? "Campus"}
                {assignment.unitName ? ` · ${assignment.unitName}` : ""}
                {assignment.familyName ? ` · ${assignment.familyName}` : ""}
              </span>
              {!isSelf ? (
                <div className="app-assignment-actions">
                  <RowActionMenu label={`Manage ${assignment.label}`}>
                    <form action={revokeAdministrativeAssignmentAction} data-row-menu-keep-open>
                      <input type="hidden" name="userId" value={member.id} />
                      <input type="hidden" name="assignmentId" value={assignment.id} />
                      <ConfirmSubmit
                        label="Remove position"
                        pendingLabel="Removing…"
                        confirmLabel="Remove position"
                        title="Remove this administrative position?"
                        description={`${member.name} will lose the ${assignment.label} assignment and its permissions. The member account is kept.`}
                        className="app-menu-item app-menu-danger w-full justify-start"
                        icon="trash"
                      />
                    </form>
                  </RowActionMenu>
                </div>
              ) : null}
            </div>
          ))}
          {assistantAssignments.map((assignment) => (
            <div key={assignment.id} className="app-assignment-row">
              <div className="app-assignment-person">
                <p className="app-assignment-name">{member.name}</p>
                <p className="app-assignment-meta">
                  Since {formatDate(assignment.startedAt)} · designation only, no full Cord administrative access
                </p>
              </div>
              <span className="app-assignment-position">
                <span className="app-position-badge">{assignment.title}</span>
              </span>
              <span className="app-assignment-meta">{assignment.campusId === member.campusId ? "Current campus" : "Campus"}</span>
              {!isSelf ? (
                <div className="app-assignment-actions">
                  <RowActionMenu label={`Manage ${assignment.title}`}>
                    <form action={removeAssistantCordAction} data-row-menu-keep-open>
                      <input type="hidden" name="userId" value={member.id} />
                      <input type="hidden" name="campusId" value={assignment.campusId} />
                      <input type="hidden" name="category" value={assignment.category} />
                      <ConfirmSubmit
                        label="Remove position"
                        pendingLabel="Removing…"
                        confirmLabel="Remove position"
                        title="Remove this Assistant Cord position?"
                        description={`${member.name} will lose the ${assignment.title} designation. The member account is kept.`}
                        className="app-menu-item app-menu-danger w-full justify-start"
                        icon="trash"
                      />
                    </form>
                  </RowActionMenu>
                </div>
              ) : null}
            </div>
          ))}
        </div>
      </Card>
      ) : null}

      {canManageAssignments && !isSelf ? (
        <Card
          title="Administrative positions"
          description="This adds the position and its tag to the existing member account. Administrative positions also add their scoped permissions. It does not create a separate account."
          action={
            <EntityFormDialog
              triggerLabel="Assign position"
              triggerIcon="plus"
              title={`Assign a position to ${member.name}`}
              description="Only the positions listed here grant administrative access."
              action={assignAdministrativePositionAction}
              submitLabel="Assign position"
              pendingLabel="Assigning…"
              size="lg"
            >
              <input type="hidden" name="userId" value={member.id} />
              <FormGrid cols={1}>
                <FormField label="Position" required>
                  <select name="positionKey" required className="field">
                    <option value="">Select a position</option>
                    {assignable.map((position) => (
                      <option key={position.key} value={position.key}>
                        {position.label}
                      </option>
                    ))}
                  </select>
                </FormField>
                <FormField label="Reason or appointment note" hint="Recorded in the assignment history and audit trail.">
                  <input name="reason" placeholder="Reason or appointment note" className="field" />
                </FormField>
              </FormGrid>
            </EntityFormDialog>
          }
        >
          <p className="text-xs leading-5 text-[var(--app-text-muted)]">Use the row menu beside an existing position to end that appointment. The member account and historical records are preserved.</p>
        </Card>
      ) : null}

      {canManage ? (
      <Card
        id="account-status"
        title="Account status"
        description="Changing status does not delete the member. Graduated accounts keep their historical records."
        action={
          <EntityFormDialog
            triggerLabel="Update status"
            triggerIcon="pencil"
            triggerVariant="secondary"
            title={`Update ${member.name}'s account status`}
            description="The reason is recorded in the member audit trail."
            action={setAccountStatusAction}
            submitLabel="Update status"
            pendingLabel="Updating…"
            size="md"
          >
            <input type="hidden" name="userId" value={member.id} />
            <FormGrid cols={1}>
              <FormField label="Status" required>
                <select name="status" defaultValue={member.status} className="field">
                  <option value="ACTIVE">Active</option>
                  <option value="SUSPENDED">Suspended</option>
                  <option value="GRADUATED">Graduated</option>
                  <option value="DEACTIVATED">Deactivated</option>
                </select>
              </FormField>
              <FormField label="Reason" required>
                <input name="reason" required placeholder="Why is the status changing?" className="field" />
              </FormField>
            </FormGrid>
          </EntityFormDialog>
        }
      >
        <p className="text-xs leading-5 text-[var(--app-text-muted)]">Current status: <StatusBadge status={member.status} /></p>
      </Card>
      ) : null}

      {canManage ? (
      <Card
        id="campus"
        title="Campus"
        description="Campus is an attribute of this member, not part of their identity. A transfer updates this same record in place — memberships, roles, tags and attendance history stay attached."
        action={
          <EntityFormDialog
            triggerLabel="Transfer campus"
            triggerIcon="workspace"
            triggerVariant="secondary"
            title={`Move ${member.name} to another campus`}
            description="This updates the existing member record. It never creates a second member."
            action={transferMemberCampusAction}
            submitLabel="Transfer campus"
            pendingLabel="Transferring…"
            size="md"
          >
            <input type="hidden" name="userId" value={member.id} />
            <FormGrid cols={1}>
              <FormField label="New campus" required hint={`Current campus: ${member.campus?.name ?? "Unassigned"}`}>
                <select name="campusKey" required defaultValue={member.campus?.key ?? ""} className="field">
                  <option value="" disabled>
                    Select a campus
                  </option>
                  {campuses.map((campus) => (
                    <option key={campus.key} value={campus.key}>
                      {campus.name}
                    </option>
                  ))}
                </select>
              </FormField>
              <FormField label="Reason" hint="Recorded in the audit trail. The member id and all relationships are preserved.">
                <input name="reason" className="field" placeholder="Why is the home campus changing?" />
              </FormField>
            </FormGrid>
          </EntityFormDialog>
        }
      >
        <p className="text-xs leading-5 text-[var(--app-text-muted)]">Current campus: <strong>{member.campus?.name ?? "Unassigned"}</strong></p>
      </Card>
      ) : null}

      {canDelete ? (
        <div id="delete-member">
          <Card title="Permanently delete member">
            <p className="mt-1 text-sm text-[var(--app-text-muted)]">
              This removes the account, sessions, memberships, registrations, attendance records, notifications and queued email records.
              Personal file cleanup runs in the background. The append-only audit trail remains.
            </p>
            <form action={deleteMemberAction} className="mt-4 flex flex-wrap items-end gap-3 border-t border-red-200 pt-4">
              <input type="hidden" name="userId" value={member.id} />
              <label className="field-label min-w-56 flex-1 text-xs">
                Deletion reason
                <input name="reason" required className="field mt-1 text-xs" />
              </label>
              <ConfirmSubmit
                label="Delete member permanently"
                pendingLabel="Deleting…"
                confirmLabel="Delete permanently"
                title="Delete this member permanently?"
                description={`${member.name}'s account and personal records will be removed. This cannot be undone.`}
                className="btn-danger px-3 py-2 text-xs"
              />
            </form>
          </Card>
        </div>
      ) : null}

      {canManageAssignments && pastAssignments.length > 0 ? (
        <Card title="Previous positions">
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {pastAssignments.map((assignment) => (
              <li key={assignment.id} className="py-2">
                <span className="font-medium">{assignment.label}</span>
                <span className="text-slate-500"> · ended {formatDate(assignment.effectiveUntil)}</span>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      {canManageAssignments ? (
      <Card title="Assignment history">
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No administrative assignment changes have been recorded for this member yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {history.map((entry) => (
              <li key={entry.id} className="py-3">
                <p className="font-medium">
                  {entry.action === "admin.assignment.grant" ? "Position granted" : "Position revoked"} · {formatDate(entry.createdAt)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  By {entry.actor?.name ?? entry.actorLabel ?? "System"}
                  {entry.reason ? ` · ${entry.reason}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      ) : null}
    </div>
  );
}
