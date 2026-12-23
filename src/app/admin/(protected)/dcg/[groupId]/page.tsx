import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { CrudDialogTrigger } from "@/components/crud/CrudDialogTrigger";
import { EntityFormDialog } from "@/components/crud/EntityFormDialog";
import { FormField, FormGrid } from "@/components/crud/FormField";
import { MemberAvatar } from "@/components/MemberAvatar";
import { MemberReference } from "@/components/members/MemberReference";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { can } from "@/lib/rbac/authorize";
import { formatDateTimeInput, formatDateTimeWAT } from "@/lib/datetime";
import {
  addDcgMemberAction,
  assignDcgFacilitatorAction,
  cancelDcgMeetingAction,
  createDcgAnnouncementAction,
  createDcgMeetingAction,
  decideDcgMembershipAction,
  deleteDcgResourceAction,
  openSessionAction,
  removeDcgFacilitatorAction,
  removeDcgMemberAction,
  updateDcgMeetingAction,
  updateDcgResourceAction,
  uploadDcgResourceAction,
} from "@/app/admin/actions";

function errorMessage(error: string): string {
  switch (error) {
    case "FORBIDDEN":
      return "You do not have permission for that DCG action.";
    case "GENDER_RESTRICTED":
      return "That member does not match this cell's gender composition.";
    case "CAMPUS_MISMATCH":
      return "That member belongs to another campus.";
    case "ALREADY_MEMBER":
      return "That member is already active in this cell.";
    case "ALREADY_IN_CELL":
      return "That member already belongs to another DCG cell. Only a campus-wide DCG administrator can transfer them.";
    case "NOT_FOUND":
      return "That record could not be found.";
    case "INVALID_WINDOW":
      return "The meeting window is invalid.";
    case "NO_FILE":
      return "Choose a file to upload.";
    case "TITLE_REQUIRED":
      return "Enter a title.";
    default:
      return `That DCG change could not be saved (${error}).`;
  }
}

export default async function AdminDcgGroupPage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{
    error?: string;
    created?: string;
    updated?: string;
    assigned?: string;
    uploaded?: string;
    deleted?: string;
  }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { groupId } = await params;
  const query = await searchParams;

  const group = await prisma.dcgGroup.findUnique({
    where: { id: groupId },
    include: {
      campus: true,
      facilitatorAssignments: {
        where: { endedAt: null },
        include: { user: { select: { id: true, name: true, email: true } } },
      },
      memberships: {
        include: {
          user: {
            select: {
              id: true,
              name: true,
              gender: true,
              department: true,
              academicLevel: true,
              photoFileId: true,
              campus: { select: { key: true } },
            },
          },
        },
        orderBy: [{ status: "asc" }, { joinedAt: "asc" }],
      },
      programs: {
        where: { scope: "DCG" },
        include: {
          attendanceSessions: {
            select: { id: true, status: true, windowStart: true, windowEnd: true, _count: { select: { records: true } } },
            orderBy: { windowStart: "desc" },
          },
        },
        orderBy: { startsAt: "desc" },
      },
      announcements: {
        where: { dcgGroupId: groupId },
        orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
        take: 20,
      },
      files: {
        where: { category: "DCG_RESOURCE", scopeDcgGroupId: groupId },
        orderBy: { createdAt: "desc" },
        take: 30,
      },
    },
  });
  if (!group) notFound();

  const allowed =
    can(actor, "dcg:manage", { campusId: group.campusId }) ||
    can(actor, "dcg:cell.manage", { campusId: group.campusId, dcgGroupId: group.id }) ||
    can(actor, "system:manage");
  if (!allowed) return <Notice tone="error">You do not have DCG management access.</Notice>;
  if (group.campus.key !== "GK") {
    return <Notice tone="error">DCG currently operates at GK campus only.</Notice>;
  }

  const canManageFacilitator =
    can(actor, "dcg:facilitator.manage", { campusId: group.campusId, dcgGroupId: group.id }) ||
    can(actor, "system:manage");
  const activeMemberships = group.memberships.filter((membership) => membership.status === "ACTIVE");
  const pendingMemberships = group.memberships.filter((membership) => membership.status === "PENDING");
  const facilitator = group.facilitatorAssignments[0]?.user ?? null;
  const existingMemberIds = new Set(group.memberships.map((membership) => membership.userId));
  const users = await prisma.user.findMany({
    where: { campusId: group.campusId, status: "ACTIVE" },
    select: { id: true, name: true, gender: true },
    orderBy: { name: "asc" },
    take: 500,
  });
  const facilitatorCandidates = users.filter((user) => user.id !== facilitator?.id);
  const addCandidates = users.filter((user) => {
    if (existingMemberIds.has(user.id)) return false;
    if (group.genderComposition === "MALE_ONLY") return user.gender === "MALE";
    if (group.genderComposition === "FEMALE_ONLY") return user.gender === "FEMALE";
    return true;
  });
  const currentCells = await prisma.dcgMembership.findMany({
    where: { userId: { in: addCandidates.map((user) => user.id) }, status: "ACTIVE", dcgGroupId: { not: group.id } },
    select: { userId: true, dcgGroup: { select: { name: true } } },
  });
  const currentCellByUser = new Map(currentCells.map((membership) => [membership.userId, membership.dcgGroup.name]));

  const now = new Date();
  const defaultMeetingStart = new Date(now.getTime() + 60 * 60 * 1000);
  const defaultMeetingEnd = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="DCG cell"
        title={group.name}
        description={[group.location, group.cellType === "OFF_CAMPUS" ? "Off campus" : "On campus", group.genderComposition.toLowerCase().replaceAll("_", " ")].filter(Boolean).join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {addCandidates.length > 0 ? (
              <EntityFormDialog
                triggerLabel="Add member"
                triggerIcon="plus"
                triggerVariant="primary"
                title="Add or move a member"
                description="Adding a member records an approved DCG membership. Moving a member from another cell ends the previous membership transactionally."
                action={addDcgMemberAction}
                submitLabel="Add / move member"
                pendingLabel="Saving…"
                size="md"
              >
                <input type="hidden" name="groupId" value={group.id} />
                <label className="field-label">
                  Member
                  <select name="userId" required className="field">
                    <option value="">Select a member</option>
                    {addCandidates.map((user) => (
                      <option key={user.id} value={user.id}>
                        {user.name}{currentCellByUser.get(user.id) ? ` · currently in ${currentCellByUser.get(user.id)}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
              </EntityFormDialog>
            ) : null}
            <Link href={`${base}/dcg`} className="btn-secondary text-xs">All DCG cells</Link>
            <Link href={`/dcg/${group.id}`} className="btn-secondary text-xs">Open member view</Link>
            <StatusBadge status={group.isActive ? "ACTIVE" : "ARCHIVED"} />
          </div>
        }
      />

      {query.error ? <Notice tone="error">{errorMessage(query.error)}</Notice> : null}
      {query.created ? <Notice tone="success">Saved.</Notice> : null}
      {query.updated ? <Notice tone="success">Change saved.</Notice> : null}
      {query.assigned ? <Notice tone="success">Member assigned.</Notice> : null}
      {query.uploaded ? <Notice tone="success">Resource uploaded.</Notice> : null}
      {query.deleted ? <Notice tone="success">Resource removed.</Notice> : null}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label="Active members" value={activeMemberships.length} hint="Approved memberships" />
        <Stat label="Pending" value={pendingMemberships.length} hint="Awaiting decision" />
        <Stat label="Meetings" value={group.programs.length} hint="DCG programs" />
        <Stat label="Resources" value={group.files.length} hint="Private files" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Facilitator" description="The facilitator manages this cell's membership, meetings, attendance, announcements and resources.">
          {facilitator ? (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <MemberAvatar name={facilitator.name} src={null} size="sm" />
                <div>
                  <p className="text-sm font-semibold text-[var(--app-text)]">{facilitator.name}</p>
                  <p className="text-xs text-[var(--app-text-muted)]">{facilitator.email}</p>
                </div>
              </div>
              {canManageFacilitator ? <form action={removeDcgFacilitatorAction}>
                <input type="hidden" name="groupId" value={group.id} />
                <ConfirmSubmit
                  label="End role"
                  pendingLabel="Saving…"
                  confirmLabel="End role"
                  title="End this facilitator role?"
                  description={`${facilitator.name} will lose access to this DCG cell. The member account is unchanged.`}
                  variant="neutral"
                  className="btn-secondary px-3 py-1.5 text-xs"
                />
              </form> : null}
            </div>
          ) : <EmptyState message="No facilitator assigned yet." />}
          {canManageFacilitator ? <form action={assignDcgFacilitatorAction} className="mt-4 flex flex-wrap items-end gap-2 border-t border-[var(--app-border)] pt-4">
            <input type="hidden" name="groupId" value={group.id} />
            <label className="field-label min-w-56 flex-1">
              Assign facilitator
              <select name="userId" required className="field text-xs">
                <option value="">Select a member</option>
                {facilitatorCandidates.map((user) => (
                  <option key={user.id} value={user.id}>{user.name}</option>
                ))}
              </select>
            </label>
            <PendingButton label="Assign" pendingLabel="Saving…" className="text-xs" />
          </form> : null}
        </Card>
      </div>

      <Card title={`Membership decisions (${pendingMemberships.length})`} description="Pending requests do not grant DCG access until approved.">
        {pendingMemberships.length === 0 ? <EmptyState message="No pending membership requests." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[760px]">
              <thead><tr><th>Member</th><th>Requested</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {pendingMemberships.map((membership) => (
                  <ClickableTableRow key={membership.id} href={`${base}/members/${membership.user.id}`}>
                    <td>
                      <MemberReference
                        href={`${base}/members/${membership.user.id}`}
                        name={membership.user.name}
                        photoUrl={membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null}
                        meta={[membership.user.department, membership.user.academicLevel ? `${membership.user.academicLevel}L` : null].filter(Boolean).join(" · ") || "Profile details not set"}
                      />
                    </td>
                    <td className="text-xs text-[var(--app-text-muted)]">{formatDateTimeWAT(membership.joinedAt)}</td>
                    <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${membership.user.name} DCG application`}>
                        <form action={decideDcgMembershipAction} data-row-menu-keep-open>
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="membershipId" value={membership.id} />
                          <input type="hidden" name="status" value="ACTIVE" />
                          <PendingButton label="Approve" pendingLabel="Saving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start" />
                        </form>
                        <RowActionSeparator />
                        <form action={decideDcgMembershipAction} data-row-menu-keep-open>
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="membershipId" value={membership.id} />
                          <input type="hidden" name="status" value="REJECTED" />
                          <PendingButton label="Reject" pendingLabel="Saving…" variant="plain" className="app-menu-item app-menu-warning w-full justify-start" />
                        </form>
                      </RowActionMenu>
                    </td>
                  </ClickableTableRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title={`Active members (${activeMemberships.length})`}>
        {activeMemberships.length === 0 ? <EmptyState message="No active members yet." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[760px]">
              <thead><tr><th>Member</th><th>Department</th><th>Level</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {activeMemberships.map((membership) => (
                  <ClickableTableRow key={membership.id} href={`${base}/members/${membership.user.id}`}>
                    <td>
                      <MemberReference
                        href={`${base}/members/${membership.user.id}`}
                        name={membership.user.name}
                        photoUrl={membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null}
                        meta={membership.user.gender ?? "Gender not set"}
                      />
                    </td>
                    <td className="text-xs text-[var(--app-text-muted)]">{membership.user.department ?? "—"}</td>
                    <td className="text-xs text-[var(--app-text-muted)]">{membership.user.academicLevel ? `${membership.user.academicLevel}L` : "—"}</td>
                    <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${membership.user.name}`}>
                        <form action={removeDcgMemberAction} data-row-menu-keep-open>
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="membershipId" value={membership.id} />
                          <ConfirmSubmit
                            label="Remove"
                            pendingLabel="Saving…"
                            confirmLabel="Remove member"
                            title="Remove this member from the DCG cell?"
                            description={`${membership.user.name} will lose active membership in ${group.name}. Historical membership records are retained.`}
                            className="app-menu-item app-menu-danger w-full justify-start"
                            icon="trash"
                          />
                        </form>
                      </RowActionMenu>
                    </td>
                  </ClickableTableRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card
        title={`Meetings (${group.programs.length})`}
        description="Each meeting is a DCG program. Attendance sessions use the same static event QR and manual marking."
        action={
          <EntityFormDialog
            triggerLabel="Create meeting"
            triggerIcon="plus"
            title="Create DCG meeting"
            description="Schedule a meeting for this cell. Attendance can be marked manually or through the static event QR."
            action={createDcgMeetingAction}
            submitLabel="Create meeting"
            pendingLabel="Saving…"
            size="lg"
          >
            <input type="hidden" name="groupId" value={group.id} />
            <FormGrid>
              <FormField label="Title" required className="sm:col-span-2">
                <input name="title" required className="field" />
              </FormField>
              <FormField label="Starts" required>
                <input name="startsAt" type="datetime-local" required defaultValue={formatDateTimeInput(defaultMeetingStart)} className="field" />
              </FormField>
              <FormField label="Ends">
                <input name="endsAt" type="datetime-local" defaultValue={formatDateTimeInput(defaultMeetingEnd)} className="field" />
              </FormField>
              <FormField label="Venue" className="sm:col-span-2">
                <input name="venue" defaultValue={group.location ?? ""} className="field" />
              </FormField>
              <FormField label="Description" className="sm:col-span-2">
                <textarea name="description" rows={3} className="field" />
              </FormField>
            </FormGrid>
          </EntityFormDialog>
        }
      >
        {group.programs.length === 0 ? <EmptyState message="No meetings yet." /> : (
          <div className="mt-4 space-y-3">
            {group.programs.map((program) => (
              <div key={program.id} className="rounded-lg border border-[var(--app-border)] p-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[var(--app-text)]">{program.title}</p>
                    <p className="text-[11px] text-[var(--app-text-muted)]">
                      {formatDateTimeWAT(program.startsAt)} → {formatDateTimeWAT(program.endsAt ?? program.startsAt)} · {program.venue ?? "Venue not set"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <CrudDialogTrigger
                      className="btn-secondary text-xs"
                      icon="pencil"
                      dialog={{
                        kind: "form",
                        title: `Edit ${program.title}`,
                        description: "Update the meeting time, venue and outline.",
                        action: updateDcgMeetingAction,
                        submitLabel: "Save meeting",
                        pendingLabel: "Saving…",
                        size: "lg",
                        content: (
                          <>
                            <input type="hidden" name="groupId" value={group.id} />
                            <input type="hidden" name="programId" value={program.id} />
                            <FormGrid>
                              <FormField label="Title" required className="sm:col-span-2">
                                <input name="title" required defaultValue={program.title} className="field" />
                              </FormField>
                              <FormField label="Starts at" required>
                                <input name="startsAt" type="datetime-local" required defaultValue={formatDateTimeInput(program.startsAt)} className="field" />
                              </FormField>
                              <FormField label="Ends at">
                                <input name="endsAt" type="datetime-local" defaultValue={program.endsAt ? formatDateTimeInput(program.endsAt) : ""} className="field" />
                              </FormField>
                              <FormField label="Venue" className="sm:col-span-2">
                                <input name="venue" defaultValue={program.venue ?? ""} className="field" />
                              </FormField>
                              <FormField label="Description" className="sm:col-span-2">
                                <textarea name="description" defaultValue={program.description ?? ""} rows={3} className="field" />
                              </FormField>
                            </FormGrid>
                          </>
                        ),
                      }}
                    >
                      Edit
                    </CrudDialogTrigger>
                    <form action={cancelDcgMeetingAction}>
                      <input type="hidden" name="groupId" value={group.id} />
                      <input type="hidden" name="programId" value={program.id} />
                      <PendingButton label="Cancel" pendingLabel="Saving…" variant="secondary" className="text-xs" />
                    </form>
                  </div>
                </div>
                <div className="mt-3 border-t border-[var(--app-border)] pt-3">
                  <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Attendance</p>
                  {program.attendanceSessions.length === 0 ? (
                    <form action={openSessionAction} className="mt-2 flex flex-wrap items-end gap-2">
                      <input type="hidden" name="programId" value={program.id} />
                      <label className="field-label">Opens<input name="windowStart" type="datetime-local" required defaultValue={formatDateTimeInput(program.startsAt)} className="field text-xs" /></label>
                      <label className="field-label">Closes<input name="windowEnd" type="datetime-local" required defaultValue={formatDateTimeInput(program.endsAt ?? program.startsAt)} className="field text-xs" /></label>
                      <PendingButton label="Open session" pendingLabel="Opening…" className="text-xs" />
                    </form>
                  ) : (
                    <ul className="mt-2 space-y-2">
                      {program.attendanceSessions.map((session) => (
                        <li key={session.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-[var(--app-surface-muted)] px-3 py-2 text-xs">
                          <span>
                            {formatDateTimeWAT(session.windowStart)} · {session._count.records} records · <StatusBadge status={session.status} />
                          </span>
                          <Link href={`${base}/attendance/${session.id}`} className="btn-secondary text-xs">Open attendance</Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card
          title="Announcements"
          description="Cell announcements are visible to active cell members. Campus DCG announcements are managed from the DCG content page."
          action={
            <CrudDialogTrigger
              className="btn-primary text-xs"
              dialog={{
                kind: "form",
                title: "Publish a cell announcement",
                description: "Visible to active members of this DCG cell.",
                action: createDcgAnnouncementAction,
                submitLabel: "Publish announcement",
                pendingLabel: "Publishing…",
                size: "lg",
                content: (
                  <>
                    <input type="hidden" name="groupId" value={group.id} />
                    <input name="title" required placeholder="Announcement title" className="field" />
                    <textarea name="body" required rows={3} placeholder="Write the announcement" className="field" />
                    <input name="expiresAt" type="datetime-local" className="field" aria-label="Expiry date and time" />
                    <OptimizedFileInput name="attachments" profile="ATTACHMENT_IMAGE" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="field" aria-label="Attachments" />
                    <label className="flex items-center gap-2 text-xs text-[var(--app-text-secondary)]"><input name="isPinned" type="checkbox" /> Pin this announcement</label>
                  </>
                ),
              }}
            >
              Publish announcement
            </CrudDialogTrigger>
          }
        >
          <div className="space-y-2">
            {group.announcements.length === 0 ? <EmptyState message="No announcements yet." /> : group.announcements.map((announcement) => (
              <div key={announcement.id} className="rounded-md border border-[var(--app-border)] p-2">
                <p className="text-xs font-semibold text-[var(--app-text)]">{announcement.title}</p>
                <p className="mt-1 line-clamp-2 text-[11px] text-[var(--app-text-muted)]">{announcement.body}</p>
                <p className="mt-1 text-[10px] text-[var(--app-text-subtle)]">{announcement.isPinned ? "Pinned · " : ""}{formatDateTimeWAT(announcement.createdAt)}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card
          title="Resources"
          description="Resources are private. Only cell members and authorized administrators can access them."
          action={
            <CrudDialogTrigger
              className="btn-secondary text-xs"
              dialog={{
                kind: "form",
                title: "Upload a cell resource",
                description: "Private files available to active members of this DCG cell.",
                action: uploadDcgResourceAction,
                submitLabel: "Upload resource",
                pendingLabel: "Uploading…",
                size: "lg",
                content: (
                  <>
                    <input type="hidden" name="groupId" value={group.id} />
                    <input name="title" placeholder="Resource title" className="field" />
                    <textarea name="description" rows={2} placeholder="Description (optional)" className="field" />
                    <select name="category" className="field" defaultValue="GUIDE">
                      <option value="GUIDE">Guide</option>
                      <option value="CURRICULUM">Curriculum</option>
                      <option value="MANUAL">Manual</option>
                      <option value="TEMPLATE">Template</option>
                      <option value="OTHER">Other</option>
                    </select>
                    <OptimizedFileInput name="file" profile="ATTACHMENT_IMAGE" required accept="image/jpeg,image/png,image/webp,application/pdf" className="field" />
                  </>
                ),
              }}
            >
              Upload resource
            </CrudDialogTrigger>
          }
        >
          <div className="space-y-2">
            {group.files.length === 0 ? <EmptyState message="No resources yet." /> : group.files.map((file) => (
              <div key={file.id} className="rounded-md border border-[var(--app-border)] p-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--app-text)]">{file.description ?? file.originalName}</p>
                    <p className="text-[10px] text-[var(--app-text-muted)]">{file.dcgCategory ?? file.category} · {Math.ceil(file.sizeBytes / 1024)} KB</p>
                  </div>
                  <Link href={`/api/files/${file.id}`} className="btn-secondary text-xs">Open</Link>
                </div>
                <CrudDialogTrigger
                  className="mt-2 text-[11px] text-[var(--app-link)] hover:underline"
                  dialog={{
                    kind: "form",
                    title: "Edit resource details",
                    description: "Update how this DCG resource appears in the cell workspace.",
                    action: updateDcgResourceAction,
                    submitLabel: "Save details",
                    pendingLabel: "Saving…",
                    size: "md",
                    content: (
                      <>
                        <input type="hidden" name="groupId" value={group.id} />
                        <input type="hidden" name="fileId" value={file.id} />
                        <FormGrid cols={1}>
                          <FormField label="Title">
                            <input name="title" defaultValue={file.description ?? ""} className="field" />
                          </FormField>
                          <FormField label="Description">
                            <textarea name="description" defaultValue={file.description ?? ""} rows={3} className="field" />
                          </FormField>
                          <FormField label="Category">
                            <select name="category" defaultValue={file.category} className="field">
                              <option value="GUIDE">Guide</option>
                              <option value="CURRICULUM">Curriculum</option>
                              <option value="MANUAL">Manual</option>
                              <option value="TEMPLATE">Template</option>
                              <option value="OTHER">Other</option>
                            </select>
                          </FormField>
                        </FormGrid>
                      </>
                    ),
                  }}
                >
                  Edit details
                </CrudDialogTrigger>
                <form action={deleteDcgResourceAction} className="mt-2">
                  <input type="hidden" name="groupId" value={group.id} />
                  <input type="hidden" name="fileId" value={file.id} />
                  <ConfirmSubmit
                    label="Remove resource"
                    pendingLabel="Removing…"
                    confirmLabel="Remove resource"
                    title="Remove this DCG resource?"
                    description={`“${file.description ?? file.originalName}” will be removed from the shared DCG library. This cannot be undone.`}
                    variant="danger"
                    className="text-xs"
                  />
                </form>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
