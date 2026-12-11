import Link from "next/link";
import { notFound } from "next/navigation";
import {
  assignAdministrativePositionAction,
  deleteMemberAction,
  revokeAdministrativeAssignmentAction,
  setAccountStatusAction,
} from "@/app/admin/actions";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { can, canManageAdministrativeAssignments, canManageMember, canReadMember } from "@/lib/rbac/authorize";
import { Card, Notice, StatusBadge } from "@/components/ui";
import { MemberKpiOverview, MemberProfileDetails, MemberProfileHero, type MemberProfileData } from "@/components/members/MemberProfile";
import { memberClassifications, memberPositions } from "@/modules/members/member-positions";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { birthdayMatchesDate, todayInLagos } from "@/modules/birthdays/birthday.rules";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { PendingButton } from "@/components/PendingButton";
import { RowActionMenu } from "@/components/RowActionMenu";
import {
  listAssignablePositions,
  listAssignmentHistory,
  listMemberAdministrativeAssignments,
} from "@/modules/administration/administrative-assignments.service";

const ERROR_LABELS: Record<string, string> = {
  FORBIDDEN: "You do not have authority to change this member's administrative privileges.",
  INACTIVE_MEMBER: "Administrative positions can only be assigned to an active member account.",
  SELF_ASSIGN_FORBIDDEN: "You cannot grant yourself an additional administrative position.",
  SELF_REVOKE_FORBIDDEN: "You cannot remove your own administrative position.",
  ASSIGNMENT_FORBIDDEN: "That appointment requires campus President, Vice-President or Super Administrator authority.",
  FORUM_MISMATCH: "That family is not the member's current academic forum.",
  CAMPUS_MISMATCH: "The member and the position must belong to the same campus.",
  INVALID_POSITION: "Select a valid administrative position.",
  POSITION_NOT_FOUND: "That position no longer exists.",
  UNIT_NOT_FOUND: "That unit no longer exists.",
  FAMILY_NOT_FOUND: "That family no longer exists.",
  ALREADY_INACTIVE: "That administrative assignment is already inactive.",
  ROLE_NOT_REVOCABLE_HERE: "That assignment cannot be removed from this page.",
  POSITION_OCCUPIED: "That position already has an active holder. End the current appointment before assigning another person.",
};

function formatDate(value: Date | null | undefined): string {
  return value ? new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(value) : "—";
}

export default async function MemberAdministrationPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ assigned?: string; revoked?: string; error?: string }>;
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
      dcgMemberships: {
        where: { status: "ACTIVE" },
        include: { dcgGroup: { select: { name: true, locationName: true } } },
      },
      tags: { include: { tag: true } },
    },
  });
  if (!member || !member.campusId) notFound();
  if (!canReadMember(actor, { ...member, unitIds: member.unitMemberships.map((m) => m.unitId), familyIds: member.familyMemberships.map((m) => m.familyId) })) notFound();

  const canReadContact = canReadMember(actor, { ...member, unitIds: member.unitMemberships.map((m) => m.unitId), familyIds: member.familyMemberships.map((m) => m.familyId) }, true) && can(actor, "members:read.contact", { campusId: member.campusId });
  const canManage = canManageMember(actor, member);
  const canManageAssignments = canManageAdministrativeAssignments(actor, member.campusId);
  const canDelete = can(actor, "system:manage", {}) && (actor.isSuperAdmin || actor.id !== member.id);
  const [assignable, assignments, history, attendance] = await Promise.all([
    canManageAssignments ? listAssignablePositions(actor, member.campusId) : Promise.resolve([]),
    canManageAssignments ? listMemberAdministrativeAssignments(member.id) : Promise.resolve([]),
    canManageAssignments ? listAssignmentHistory(member.id) : Promise.resolve([]),
    getAttendanceKpi(member.id, member.campusId ? { campusId: member.campusId } : {}),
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
    tags: member.tags.map((tag) => tag.tag.name),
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

      <MemberKpiOverview member={profile} attendance={attendance} />
      <MemberProfileDetails member={profile} showPrivate={canReadContact} />

      {canManageAssignments ? (
      <Card title="Administrative positions">
        <p className="mt-1 text-sm text-[var(--app-text-muted)]">Only the positions listed here grant administrative access.</p>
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
        </div>
      </Card>
      ) : null}

      {canManageAssignments && !isSelf ? (
        <Card title="Assign an administrative position">
          <p className="mt-1 text-sm text-slate-500">
            This adds the position, its tag and its scoped permissions to the existing member account. It does not create a separate account.
          </p>
          <form action={assignAdministrativePositionAction} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input type="hidden" name="userId" value={member.id} />
            <select name="positionKey" required className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select a position</option>
              {assignable.map((position) => (
                <option key={position.key} value={position.key}>
                  {position.label}
                </option>
              ))}
            </select>
            <input
              name="reason"
              placeholder="Reason or appointment note"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <PendingButton label="Assign position" pendingLabel="Assigning…" className="px-4 py-2 text-sm" />
          </form>
        </Card>
      ) : null}

      {canManage ? (
      <Card id="account-status" title="Account status">
        <p className="mt-1 text-sm text-slate-500">
          Changing status does not delete the member. Graduated accounts keep their historical records.
        </p>
        <form action={setAccountStatusAction} className="mt-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="userId" value={member.id} />
          <label className="text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Status</span>
            <select name="status" defaultValue={member.status} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="GRADUATED">Graduated</option>
              <option value="DEACTIVATED">Deactivated</option>
            </select>
          </label>
          <label className="min-w-64 flex-1 text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Reason</span>
            <input name="reason" required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <PendingButton label="Update status" pendingLabel="Updating…" variant="secondary" className="px-4 py-2 text-sm" />
        </form>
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
