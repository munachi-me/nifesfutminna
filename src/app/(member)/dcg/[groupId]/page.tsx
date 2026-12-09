import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { MemberAvatar } from "@/components/MemberAvatar";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { formatDateTimeInput, formatDateTimeWAT } from "@/lib/datetime";
import {
  addDcgMemberAction,
  cancelDcgMeetingAction,
  createDcgAnnouncementAction,
  createDcgMeetingAction,
  decideDcgMembershipAction,
  deleteDcgResourceAction,
  joinDcgAction,
  leaveDcgAction,
  openDcgSessionAction,
  removeDcgMemberAction,
  updateDcgMeetingAction,
  updateDcgResourceAction,
  uploadDcgResourceAction,
} from "../../actions";
import { canManageDcgMeetings, getDcgCellForAdmin, getDcgCellForMember } from "@/modules/dcg/dcg.service";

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

export default async function DcgCellPage({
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
    left?: string;
  }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { groupId } = await params;
  const query = await searchParams;

  const group = await prisma.dcgGroup.findUnique({
    where: { id: groupId },
    include: {
      campus: true,
      facilitatorAssignments: {
        where: { endedAt: null },
        include: { user: { select: { id: true, name: true } } },
      },
      _count: { select: { memberships: { where: { status: "ACTIVE" } } } },
    },
  });
  if (!group || !group.isActive) notFound();
  if (group.campus.key !== "GK") return <Notice tone="error">DCG currently operates at GK campus only.</Notice>;

  const membership = await prisma.dcgMembership.findUnique({
    where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: actor.id } },
  });
  const facilitator = group.facilitatorAssignments[0] ?? null;
  const isFacilitator = facilitator?.userId === actor.id;
  const isActive = membership?.status === "ACTIVE";
  const canManage = canManageDcgMeetings(actor, group);
  const [memberView, adminView] = await Promise.all([
    isActive || isFacilitator ? getDcgCellForMember(actor, groupId) : Promise.resolve(null),
    canManage ? getDcgCellForAdmin(actor, groupId) : Promise.resolve(null),
  ]);
  const data = adminView?.ok ? adminView.group : memberView?.ok ? memberView.group : null;
  const meetings = data?.programs ?? [];
  const sessions = canManage && meetings.length > 0
    ? await prisma.attendanceSession.findMany({
        where: { programId: { in: meetings.map((meeting) => meeting.id) } },
        select: {
          id: true,
          programId: true,
          status: true,
          windowStart: true,
          windowEnd: true,
          _count: { select: { records: true } },
        },
        orderBy: { windowStart: "desc" },
      })
    : [];
  const sessionsByProgram = new Map<string, typeof sessions>();
  for (const session of sessions) {
    const list = sessionsByProgram.get(session.programId) ?? [];
    list.push(session);
    sessionsByProgram.set(session.programId, list);
  }
  const pendingMemberships = data?.memberships.filter((member) => member.status === "PENDING") ?? [];
  const activeMemberships = data?.memberships.filter((member) => member.status === "ACTIVE") ?? [];
  const activeMemberIds = new Set(activeMemberships.map((member) => member.userId));
  const candidates = canManage
    ? await prisma.user.findMany({
        where: {
          campusId: group.campusId,
          status: "ACTIVE",
          ...(group.genderComposition === "MALE_ONLY"
            ? { gender: "MALE" }
            : group.genderComposition === "FEMALE_ONLY"
              ? { gender: "FEMALE" }
              : {}),
        },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
        take: 500,
      })
    : [];
  const addCandidates = candidates.filter((candidate) => !activeMemberIds.has(candidate.id));
  const now = new Date();
  const defaultMeetingStart = new Date(now.getTime() + 60 * 60 * 1000);
  const defaultMeetingEnd = new Date(now.getTime() + 2 * 60 * 60 * 1000);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="DCG cell"
        title={group.name}
        description={[group.location, group.cellType === "OFF_CAMPUS" ? "Off campus" : "On campus", `${group._count.memberships} member${group._count.memberships === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dcg/find" className="btn-secondary text-xs">Find a DCG cell</Link>
            {isFacilitator ? <Link href="/dcg/manage" className="btn-secondary text-xs">Facilitator workspace</Link> : null}
            {membership?.status === "ACTIVE" ? <StatusBadge status="ACTIVE" /> : null}
          </div>
        }
      />

      {query.error ? <Notice tone="error">{errorMessage(query.error)}</Notice> : null}
      {query.created ? <Notice tone="success">Saved.</Notice> : null}
      {query.updated ? <Notice tone="success">Change saved.</Notice> : null}
      {query.assigned ? <Notice tone="success">Member assigned.</Notice> : null}
      {query.uploaded ? <Notice tone="success">Resource uploaded.</Notice> : null}
      {query.deleted ? <Notice tone="success">Resource removed.</Notice> : null}
      {query.left ? <Notice tone="success">You left this DCG cell.</Notice> : null}

      {!isActive && !isFacilitator ? (
        <Card title="Join this cell" description="Membership needs approval from the cell facilitator. You can leave at any time.">
          {membership?.status === "PENDING" ? (
            <Notice tone="info">Your request is pending facilitator approval.</Notice>
          ) : (
            <form action={joinDcgAction}>
              <input type="hidden" name="groupId" value={group.id} />
              <PendingButton label="Request to join" pendingLabel="Sending…" className="text-xs" />
            </form>
          )}
        </Card>
      ) : null}

      {isActive ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] p-3">
          <p className="text-xs text-[var(--app-text-muted)]">You are an active member of this cell.</p>
          <form action={leaveDcgAction}>
            <input type="hidden" name="groupId" value={group.id} />
            <PendingButton label="Leave cell" pendingLabel="Leaving…" variant="secondary" className="text-xs" />
          </form>
        </div>
      ) : null}

      {data ? (
        <>
          <div className="grid gap-5 xl:grid-cols-2">
            <Card title="Cell information">
              <dl className="grid gap-2 text-xs sm:grid-cols-2">
                <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Location</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{group.location ?? "Not set"}</dd></div>
                <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Type</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{group.cellType === "OFF_CAMPUS" ? "Off campus" : "On campus"}</dd></div>
                <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Composition</dt><dd className="mt-0.5 capitalize text-[var(--app-text-secondary)]">{group.genderComposition.toLowerCase().replaceAll("_", " ")}</dd></div>
                <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Meeting</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{group.meetingSchedule ?? "Not set"}</dd></div>
                <div><dt className="font-semibold uppercase tracking-[0.08em] text-[var(--app-text-subtle)]">Facilitator</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{facilitator?.user.name ?? "Not assigned"}</dd></div>
              </dl>
            </Card>

            <Card title="Announcements" description="Cell announcements are private to active members.">
              {canManage ? (
                <form action={createDcgAnnouncementAction} className="space-y-2 border-b border-[var(--app-border)] pb-3">
                  <input type="hidden" name="groupId" value={group.id} />
                  <input name="title" required placeholder="Announcement title" className="field text-xs" />
                  <textarea name="body" required rows={3} placeholder="Write the announcement" className="field text-xs" />
                  <label className="flex items-center gap-2 text-xs text-[var(--app-text-secondary)]"><input name="isPinned" type="checkbox" /> Pin this announcement</label>
                  <PendingButton label="Publish" pendingLabel="Publishing…" className="text-xs" />
                </form>
              ) : null}
              <div className="mt-3 space-y-2">
                {(data.announcements ?? []).length === 0 ? <EmptyState message="No announcements yet." /> : data.announcements.map((announcement) => (
                  <div key={announcement.id} className="rounded-md border border-[var(--app-border)] p-2">
                    <p className="text-xs font-semibold text-[var(--app-text)]">{announcement.isPinned ? "📌 " : ""}{announcement.title}</p>
                    <p className="mt-1 line-clamp-3 text-[11px] text-[var(--app-text-muted)]">{announcement.body}</p>
                    <p className="mt-1 text-[10px] text-[var(--app-text-subtle)]">DCG · {formatDateTimeWAT(announcement.createdAt)}</p>
                  </div>
                ))}
              </div>
            </Card>
          </div>

          <Card title={`Meetings (${meetings.length})`} description="Meetings are cell programs. Attendance can be marked manually or by the static event QR code.">
            {canManage ? (
              <form action={createDcgMeetingAction} className="grid gap-3 border-b border-[var(--app-border)] pb-4 sm:grid-cols-2 xl:grid-cols-4">
                <input type="hidden" name="groupId" value={group.id} />
                <label className="field-label">Title<input name="title" required className="field" /></label>
                <label className="field-label">Starts<input name="startsAt" type="datetime-local" required defaultValue={formatDateTimeInput(defaultMeetingStart)} className="field" /></label>
                <label className="field-label">Ends<input name="endsAt" type="datetime-local" defaultValue={formatDateTimeInput(defaultMeetingEnd)} className="field" /></label>
                <label className="field-label">Venue<input name="venue" defaultValue={group.location ?? ""} className="field" /></label>
                <label className="field-label sm:col-span-2 xl:col-span-3">Description<textarea name="description" rows={2} className="field" /></label>
                <div className="flex items-end"><PendingButton label="Create meeting" pendingLabel="Saving…" className="btn-primary text-xs" /></div>
              </form>
            ) : null}
            {meetings.length === 0 ? <EmptyState message="No meetings scheduled." /> : (
              <div className="mt-4 space-y-3">
                {meetings.map((meeting) => (
                  <div key={meeting.id} className="rounded-lg border border-[var(--app-border)] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[var(--app-text)]">{meeting.title}</p>
                        <p className="text-[11px] text-[var(--app-text-muted)]">{formatDateTimeWAT(meeting.startsAt)} → {formatDateTimeWAT(meeting.endsAt ?? meeting.startsAt)} · {meeting.venue ?? "Venue not set"}</p>
                        {meeting.description ? <p className="mt-1 line-clamp-2 text-[11px] text-[var(--app-text-secondary)]">{meeting.description}</p> : null}
                      </div>
                      {canManage ? (
                        <div className="flex flex-wrap gap-2">
                          <details>
                            <summary className="btn-secondary cursor-pointer list-none text-xs">Edit</summary>
                            <form action={updateDcgMeetingAction} className="mt-2 space-y-2 rounded-lg border border-[var(--app-border)] p-2">
                              <input type="hidden" name="groupId" value={group.id} />
                              <input type="hidden" name="programId" value={meeting.id} />
                              <input name="title" required defaultValue={meeting.title} className="field text-xs" />
                              <input name="startsAt" type="datetime-local" required defaultValue={formatDateTimeInput(meeting.startsAt)} className="field text-xs" />
                              <input name="endsAt" type="datetime-local" defaultValue={meeting.endsAt ? formatDateTimeInput(meeting.endsAt) : ""} className="field text-xs" />
                              <input name="venue" defaultValue={meeting.venue ?? ""} className="field text-xs" />
                              <textarea name="description" defaultValue={meeting.description ?? ""} rows={2} className="field text-xs" />
                              <PendingButton label="Save meeting" pendingLabel="Saving…" className="text-xs" />
                            </form>
                          </details>
                          <form action={cancelDcgMeetingAction}>
                            <input type="hidden" name="groupId" value={group.id} />
                            <input type="hidden" name="programId" value={meeting.id} />
                            <PendingButton label="Cancel" pendingLabel="Saving…" variant="secondary" className="text-xs" />
                          </form>
                        </div>
                      ) : null}
                    </div>
                    {canManage ? (
                      <div className="mt-3 border-t border-[var(--app-border)] pt-3">
                        <p className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Attendance</p>
                        {(sessionsByProgram.get(meeting.id) ?? []).length === 0 ? (
                          <form action={openDcgSessionAction} className="mt-2 flex flex-wrap items-end gap-2">
                            <input type="hidden" name="groupId" value={group.id} />
                            <input type="hidden" name="programId" value={meeting.id} />
                            <label className="field-label">Opens<input name="windowStart" type="datetime-local" required defaultValue={formatDateTimeInput(meeting.startsAt)} className="field text-xs" /></label>
                            <label className="field-label">Closes<input name="windowEnd" type="datetime-local" required defaultValue={formatDateTimeInput(meeting.endsAt ?? meeting.startsAt)} className="field text-xs" /></label>
                            <PendingButton label="Open session" pendingLabel="Opening…" className="text-xs" />
                          </form>
                        ) : (
                          <ul className="mt-2 space-y-2">
                            {(sessionsByProgram.get(meeting.id) ?? []).map((session) => (
                              <li key={session.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-[var(--app-surface-muted)] px-3 py-2 text-xs">
                                <span>{formatDateTimeWAT(session.windowStart)} · {session._count.records} records · <StatusBadge status={session.status} /></span>
                                <Link href={`/dcg/attendance/${session.id}`} className="btn-secondary text-xs">Open attendance</Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>

          {canManage ? (
            <Card title={`Membership decisions (${pendingMemberships.length})`} description="Approve or reject requests. Pending requests do not grant access.">
              {pendingMemberships.length === 0 ? <EmptyState message="No pending requests." /> : (
                <div className="space-y-2">
                  {pendingMemberships.map((member) => (
                    <div key={member.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-[var(--app-border)] p-2">
                      <div className="flex items-center gap-2">
                        <MemberAvatar name={member.user.name} src={member.user.photoFileId ? `/api/members/${member.user.id}/photo` : null} size="xs" />
                        <div>
                          <p className="text-xs font-semibold text-[var(--app-text)]">{member.user.name}</p>
                          <p className="text-[10px] text-[var(--app-text-muted)]">{[member.user.department, member.user.academicLevel ? `${member.user.academicLevel}L` : null].filter(Boolean).join(" · ")}</p>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <form action={decideDcgMembershipAction}>
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="membershipId" value={member.id} />
                          <input type="hidden" name="status" value="ACTIVE" />
                          <PendingButton label="Approve" pendingLabel="Saving…" className="btn-primary text-xs" />
                        </form>
                        <form action={decideDcgMembershipAction}>
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="membershipId" value={member.id} />
                          <input type="hidden" name="status" value="REJECTED" />
                          <PendingButton label="Reject" pendingLabel="Saving…" variant="secondary" className="text-xs" />
                        </form>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ) : null}

          <Card title={`Members (${activeMemberships.length})`} description="Membership is private to the cell.">
            <div className="grid gap-2 sm:grid-cols-2">
              {activeMemberships.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-2 rounded-md border border-[var(--app-border)] p-2">
                  <div className="flex items-center gap-2">
                    <MemberAvatar name={member.user.name} src={member.user.photoFileId ? `/api/members/${member.user.id}/photo` : null} size="xs" />
                    <div>
                      <p className="text-xs font-semibold text-[var(--app-text)]">{member.user.name}</p>
                      <p className="text-[10px] text-[var(--app-text-muted)]">{[member.user.department, member.user.academicLevel ? `${member.user.academicLevel}L` : null].filter(Boolean).join(" · ") || "Profile details not set"}</p>
                    </div>
                  </div>
                  {canManage ? (
                    <form action={removeDcgMemberAction}>
                      <input type="hidden" name="groupId" value={group.id} />
                      <input type="hidden" name="membershipId" value={member.id} />
                      <PendingButton label="Remove" pendingLabel="Saving…" variant="secondary" className="text-xs" />
                    </form>
                  ) : null}
                </div>
              ))}
            </div>
            {canManage ? (
              <form action={addDcgMemberAction} className="mt-4 flex flex-wrap items-end gap-2 border-t border-[var(--app-border)] pt-4">
                <input type="hidden" name="groupId" value={group.id} />
                <label className="field-label min-w-56 flex-1">
                  Add a member
                  <select name="userId" required className="field text-xs">
                    <option value="">Select a member</option>
                    {addCandidates.map((candidate) => (
                      <option key={candidate.id} value={candidate.id}>{candidate.name}</option>
                    ))}
                  </select>
                </label>
                <PendingButton label="Add member" pendingLabel="Saving…" className="text-xs" />
              </form>
            ) : null}
          </Card>

          <Card title="Resources" description="Private files for this cell. PDFs and images only.">
            {canManage ? (
              <form action={uploadDcgResourceAction} className="space-y-2 border-b border-[var(--app-border)] pb-4">
                <input type="hidden" name="groupId" value={group.id} />
                <input name="title" placeholder="Resource title" className="field text-xs" />
                <textarea name="description" rows={2} placeholder="Description (optional)" className="field text-xs" />
                <select name="category" className="field text-xs" defaultValue="GUIDE">
                  <option value="GUIDE">Guide</option>
                  <option value="CURRICULUM">Curriculum</option>
                  <option value="MANUAL">Manual</option>
                  <option value="TEMPLATE">Template</option>
                  <option value="OTHER">Other</option>
                </select>
                <OptimizedFileInput name="file" profile="ATTACHMENT_IMAGE" required accept="image/jpeg,image/png,image/webp,application/pdf" className="field text-xs" />
                <PendingButton label="Upload resource" pendingLabel="Uploading…" className="text-xs" />
              </form>
            ) : null}
            <div className="mt-3 space-y-2">
              {(data.files ?? []).length === 0 ? <EmptyState message="No resources yet." /> : data.files.map((file) => (
                <div key={file.id} className="rounded-md border border-[var(--app-border)] p-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--app-text)]">{file.description ?? file.originalName}</p>
                      <p className="text-[10px] text-[var(--app-text-muted)]">{file.dcgCategory ?? file.category} · {Math.ceil(file.sizeBytes / 1024)} KB</p>
                    </div>
                    <Link href={`/api/files/${file.id}`} className="btn-secondary text-xs">Open</Link>
                  </div>
                  {canManage ? (
                    <>
                      <details className="mt-2">
                        <summary className="cursor-pointer text-[11px] text-[var(--app-link)]">Edit details</summary>
                        <form action={updateDcgResourceAction} className="mt-2 space-y-2">
                          <input type="hidden" name="groupId" value={group.id} />
                          <input type="hidden" name="fileId" value={file.id} />
                          <input name="title" defaultValue={file.description ?? ""} className="field text-xs" />
                          <textarea name="description" defaultValue={file.description ?? ""} rows={2} className="field text-xs" />
                          <select name="category" defaultValue={file.category} className="field text-xs">
                            <option value="GUIDE">Guide</option>
                            <option value="CURRICULUM">Curriculum</option>
                            <option value="MANUAL">Manual</option>
                            <option value="TEMPLATE">Template</option>
                            <option value="OTHER">Other</option>
                          </select>
                          <PendingButton label="Save details" pendingLabel="Saving…" className="text-xs" />
                        </form>
                      </details>
                      <form action={deleteDcgResourceAction} className="mt-2">
                        <input type="hidden" name="groupId" value={group.id} />
                        <input type="hidden" name="fileId" value={file.id} />
                        <PendingButton label="Remove resource" pendingLabel="Removing…" variant="secondary" className="text-xs" />
                      </form>
                    </>
                  ) : null}
                </div>
              ))}
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}
