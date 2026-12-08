import { notFound } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can } from "@/lib/rbac/authorize";
import { MemberCombobox, type PickerMember } from "@/components/app/MemberCombobox";
import { RowActionMenu } from "@/components/RowActionMenu";
import { memberPositions } from "@/modules/members/member-positions";
import { AttendanceKpi } from "@/components/members/AttendanceKpi";
import { aggregateAttendanceKpis, EMPTY_ATTENDANCE_KPI, getAttendanceKpis } from "@/modules/attendance/attendance-kpi.service";
import {
  appointUnitAnnouncementExcoAction,
  assignUnitHeadAction,
  decideUnitApplicationAction,
  revokeAnnouncementExcoAction,
  setMembershipStatusAction,
  updateUnitAction,
} from "@/app/admin/actions";

export default async function UnitAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ unitId: string }>;
  searchParams: Promise<{ decided?: string; assigned?: string; updated?: string; exco?: string; excoRemoved?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { unitId } = await params;
  const { error, exco, excoRemoved } = await searchParams;

  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    include: {
      campus: true,
      memberships: {
        where: { status: "ACTIVE" },
        include: { user: { select: { id: true, name: true, gender: true, academicLevel: true } } },
        orderBy: { role: "asc" },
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
  const excoCandidates = unit.memberships.filter(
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
  const attendance = await getAttendanceKpis(unit.memberships.map((membership) => membership.user.id), { campusId: unit.campusId, unitId: unit.id });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Unit administration"
        title={unit.name}
        description={`${unit.campus.name} campus · ${unit.headDesignation}${unit.alias ? ` · ${unit.alias}` : ""}`}
        actions={<StatusBadge status={unit.isActive ? "ACTIVE" : "ARCHIVED"} />}
      />
      {error ? <Notice tone="error">That unit change could not be completed ({error}).</Notice> : null}
      {exco ? <Notice tone="success">Announcement executive appointed. Their access is limited to this unit&apos;s announcements.</Notice> : null}
      {excoRemoved ? <Notice tone="success">Announcement executive access removed.</Notice> : null}
      <AttendanceKpi kpi={aggregateAttendanceKpis(attendance.values())} label="Unit attendance consistency" />

      {canManage ? (
        <Card title="Unit configuration" description="These values are configurable records. Changing them does not create a new unit or duplicate the Unit Head identity.">
          <form action={updateUnitAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="unitId" value={unit.id} />
            <label className="field-label">
              Name
              <input name="name" required defaultValue={unit.name} className="field" />
            </label>
            <label className="field-label">
              Head designation
              <input name="headDesignation" required defaultValue={unit.headDesignation} className="field" />
            </label>
            <label className="field-label">
              Alias
              <input name="alias" defaultValue={unit.alias ?? ""} className="field" />
            </label>
            <label className="field-label">
              Description
              <input name="description" defaultValue={unit.description ?? ""} className="field" />
            </label>
            <label className="flex items-center gap-2 text-sm text-[var(--app-text-secondary)]">
              <input name="isActive" type="checkbox" defaultChecked={unit.isActive} /> Active
            </label>
            <div className="flex items-end">
              <PendingButton label="Save unit" pendingLabel="Saving…" className="btn-primary" />
            </div>
          </form>
        </Card>
      ) : null}

      <Card
        title="Unit Head"
        description="The Unit Head receives scoped administrative access to this unit only. Other unit executives receive no administrative access."
      >
        {(() => {
          const head = unit.memberships.find((membership) => membership.role === "HEAD");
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
                    <RowActionMenu label={`Assign ${unit.headDesignation}`}>
                      <form action={assignUnitHeadAction} className="space-y-2 p-2">
                        <input type="hidden" name="unitId" value={unit.id} />
                        <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                        <MemberCombobox members={pickerMembers} label="Unit Head" placeholder="Search member" required />
                        <PendingButton label="Set Unit Head" pendingLabel="Assigning…" className="w-full px-2 py-1.5 text-xs" />
                      </form>
                    </RowActionMenu>
                  </div>
                ) : null}
              </div>
            </div>
          );
        })()}
      </Card>

      <Card title={`Pending applications (${unit.applications.length})`}>
        {unit.applications.length === 0 ? <EmptyState message="No pending applications." /> : (
          <ul className="space-y-2 text-sm">
            {unit.applications.map((application) => (
              <li key={application.id} className="rounded-md border border-slate-100 p-2">
                <p>{application.user.name}{application.note ? ` — ${application.note}` : ""}</p>
                {canDecide ? (
                  <div className="mt-1 flex gap-2">
                    <form action={decideUnitApplicationAction}>
                      <input type="hidden" name="applicationId" value={application.id} />
                      <input type="hidden" name="decision" value="APPROVED" />
                      <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                      <PendingButton label="Approve" pendingLabel="Approving…" variant="plain" className="text-xs text-green-700 hover:underline" />
                    </form>
                    <form action={decideUnitApplicationAction}>
                      <input type="hidden" name="applicationId" value={application.id} />
                      <input type="hidden" name="decision" value="REJECTED" />
                      <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                      <PendingButton label="Reject" pendingLabel="Rejecting…" variant="plain" className="app-link-danger text-xs" />
                    </form>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Members (${unit.memberships.length})`}>
        <ul className="divide-y divide-slate-100 text-sm">
          {unit.memberships.map((membership) => (
            <li key={membership.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span className="flex items-center gap-3">{membership.user.name} {membership.role === "HEAD" ? "(Head)" : ""}<AttendanceKpi kpi={attendance.get(membership.user.id) ?? EMPTY_ATTENDANCE_KPI} compact /></span>
              {canManage && membership.role !== "HEAD" ? (
                <form action={setMembershipStatusAction} className="flex items-center gap-1">
                  <input type="hidden" name="kind" value="unit" />
                  <input type="hidden" name="membershipId" value={membership.id} />
                  <input type="hidden" name="status" value="REMOVED" />
                  <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                  <input name="reason" placeholder="Reason" required className="w-32 rounded-md border border-[var(--app-border-strong)] bg-[var(--app-surface)] p-1 text-xs" />
                  <ConfirmSubmit
                    label="Remove"
                    pendingLabel="Removing…"
                    confirmLabel="Remove member"
                    title="Remove this member from the unit?"
                    description={`${membership.user.name} will lose active membership in ${unit.name}. Historical membership records are retained.`}
                    className="btn-danger-soft px-2 py-1 text-xs"
                  />
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>

      {canManage ? (
        <Card
          title="Announcement executives"
          description="Announcement-only administration. They can create, update and delete announcements for this unit; they receive no member, program, attendance or other administrative access."
          action={excoCandidates.length > 0 ? (
            <RowActionMenu label="Appoint announcement executive">
              <form action={appointUnitAnnouncementExcoAction} className="space-y-2 p-2">
                <input type="hidden" name="unitId" value={unit.id} />
                <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                <MemberCombobox members={excoPickerMembers} label="Active unit member" placeholder="Search active unit member" required />
                <input name="reason" placeholder="Optional note" className="field text-xs" />
                <PendingButton label="Appoint executive" pendingLabel="Appointing…" className="w-full px-2 py-1.5 text-xs" />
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
                        <form action={revokeAnnouncementExcoAction} className="space-y-2 p-2">
                          <input type="hidden" name="assignmentId" value={assignment.id} />
                          <input type="hidden" name="returnTo" value={`${base}/units/${unit.id}`} />
                          <input name="reason" required placeholder="Reason" className="field text-xs" />
                          <ConfirmSubmit
                            label="Remove access"
                            pendingLabel="Removing…"
                            confirmLabel="Remove announcement access"
                            title="Remove this announcement executive?"
                            description={`${assignment.user.name} will no longer create, update or delete ${unit.name} announcements.`}
                            className="btn-danger-soft w-full px-2 py-1.5 text-xs"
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
