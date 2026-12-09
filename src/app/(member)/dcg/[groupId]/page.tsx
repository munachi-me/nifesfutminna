import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { MemberReference } from "@/components/members/MemberReference";
import { formatDateTimeWAT } from "@/lib/datetime";
import { joinDcgAction, leaveDcgAction, withdrawExitRequestAction } from "../../actions";
import { getDcgCellForMember } from "@/modules/dcg/dcg.service";
import { listExitRequestsForMember } from "@/modules/membership-exit/exit.service";

function errorMessage(error: string): string {
  switch (error) {
    case "FORBIDDEN":
      return "You do not have permission for that DCG action.";
    case "GENDER_RESTRICTED":
      return "That member does not match this cell's gender composition.";
    case "CAMPUS_MISMATCH":
      return "That member belongs to another campus.";
    case "NOT_FOUND":
      return "That record could not be found.";
    case "DUPLICATE_PENDING":
      return "You already have a pending exit request for this cell.";
    default:
      return `That DCG change could not be saved (${error}).`;
  }
}

export default async function DcgCellPage({
  params,
  searchParams,
}: {
  params: Promise<{ groupId: string }>;
  searchParams: Promise<{ error?: string; left?: string; requested?: string; exitRequested?: string; exitWithdrawn?: string }>;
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

  const [membership, exitRequests] = await Promise.all([
    prisma.dcgMembership.findUnique({
      where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: actor.id } },
    }),
    listExitRequestsForMember(actor),
  ]);
  const pendingExit = membership
    ? exitRequests.find((request) => request.membershipType === "DCG" && request.membershipId === membership.id && request.status === "PENDING") ?? null
    : null;
  const facilitator = group.facilitatorAssignments[0] ?? null;
  const isFacilitator = facilitator?.userId === actor.id;
  const isActive = membership?.status === "ACTIVE";
  const memberView = isActive || isFacilitator ? await getDcgCellForMember(actor, groupId) : null;
  const data = memberView?.ok ? memberView.group : null;
  const meetings = data?.programs ?? [];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="DCG cell"
        title={group.name}
        description={[group.location, group.cellType === "OFF_CAMPUS" ? "Off campus" : "On campus", `${group._count.memberships} member${group._count.memberships === 1 ? "" : "s"}`].filter(Boolean).join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/dcg" className="btn-secondary text-xs">All DCG cells</Link>
            {isFacilitator ? <Link href={`/admin/dcg/${group.id}`} className="btn-secondary text-xs">Manage in Admin Portal</Link> : null}
            {membership?.status === "ACTIVE" ? <StatusBadge status="ACTIVE" /> : null}
          </div>
        }
      />

      {query.error ? <Notice tone="error">{errorMessage(query.error)}</Notice> : null}
      {query.left ? <Notice tone="success">You left this DCG cell.</Notice> : null}
      {query.requested ? <Notice tone="success">Your request was sent to the facilitator.</Notice> : null}
      {query.exitRequested ? <Notice tone="success">Your request to leave this cell was sent to the facilitator for approval. You remain a member until it is approved.</Notice> : null}
      {query.exitWithdrawn ? <Notice tone="success">Your pending exit request was withdrawn.</Notice> : null}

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
          <p className="flex flex-wrap items-center gap-2 text-xs text-[var(--app-text-muted)]">
            You are an active member of this cell.
            {pendingExit ? <StatusBadge status="PENDING" /> : null}
          </p>
          {pendingExit ? (
            <form action={withdrawExitRequestAction}>
              <input type="hidden" name="requestId" value={pendingExit.id} />
              <input type="hidden" name="returnTo" value={`/dcg/${group.id}`} />
              <PendingButton label="Withdraw exit request" pendingLabel="Withdrawing…" variant="secondary" className="text-xs" />
            </form>
          ) : (
            <form action={leaveDcgAction} className="flex flex-wrap items-center justify-end gap-1.5">
              <input type="hidden" name="membershipId" value={membership.id} />
              <input type="hidden" name="groupId" value={group.id} />
              <input name="reason" placeholder="Reason (optional)" className="field h-8 w-36 py-1 text-[11px]" />
              <ConfirmSubmit
                label="Request to leave"
                confirmLabel="Submit request"
                pendingLabel="Submitting…"
                title="Request to leave this cell?"
                description="The cell facilitator will review your request. You stay a member until it is approved, and you can withdraw the request before then."
                variant="warning"
                className="btn-secondary text-xs"
              />
            </form>
          )}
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
              <div className="space-y-2">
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

          <Card title={`Meetings (${meetings.length})`} description="Meetings are cell programs. Check-in uses the static event QR code shared by the facilitator.">
            {meetings.length === 0 ? <EmptyState message="No meetings scheduled." /> : (
              <div className="mt-4 space-y-3">
                {meetings.map((meeting) => (
                  <div key={meeting.id} className="rounded-lg border border-[var(--app-border)] p-3">
                    <p className="text-sm font-semibold text-[var(--app-text)]">{meeting.title}</p>
                    <p className="text-[11px] text-[var(--app-text-muted)]">{formatDateTimeWAT(meeting.startsAt)} → {formatDateTimeWAT(meeting.endsAt ?? meeting.startsAt)} · {meeting.venue ?? "Venue not set"}</p>
                    {meeting.description ? <p className="mt-1 line-clamp-2 text-[11px] text-[var(--app-text-secondary)]">{meeting.description}</p> : null}
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card title={`Members (${data.memberships.length})`} description="Membership is private to the cell.">
            <div className="grid gap-2 sm:grid-cols-2">
              {data.memberships.map((member) => (
                <div key={member.id} className="flex items-center justify-between gap-2 rounded-md border border-[var(--app-border)] p-2">
                  <MemberReference
                    href={`/directory/${member.user.id}`}
                    name={member.user.name}
                    photoUrl={member.user.photoFileId ? `/api/members/${member.user.id}/photo` : null}
                    meta={[member.user.department, member.user.academicLevel ? `${member.user.academicLevel}L` : null].filter(Boolean).join(" · ") || "Profile details not set"}
                  />
                </div>
              ))}
            </div>
          </Card>

          <Card title="Resources" description="Private files for this cell. PDFs and images only.">
            <div className="space-y-2">
              {(data.files ?? []).length === 0 ? <EmptyState message="No resources yet." /> : data.files.map((file) => (
                <div key={file.id} className="rounded-md border border-[var(--app-border)] p-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[var(--app-text)]">{file.description ?? file.originalName}</p>
                      <p className="text-[10px] text-[var(--app-text-muted)]">{file.dcgCategory ?? file.category} · {Math.ceil(file.sizeBytes / 1024)} KB</p>
                    </div>
                    <Link href={`/api/files/${file.id}`} className="btn-secondary text-xs">Open</Link>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </>
      ) : null}
    </div>
  );
}
