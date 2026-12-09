import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PersonRow } from "@/components/PersonRow";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { applyToFamilyAction, leaveFamilyAction, withdrawExitRequestAction } from "../actions";
import { listExitRequestsForMember } from "@/modules/membership-exit/exit.service";

function roleLabel(role: "MEMBER" | "EXECUTIVE" | "HEAD"): string {
  return role === "HEAD" ? "Forum Head" : role === "EXECUTIVE" ? "Executive" : "Member";
}

export default async function FamiliesPage({
  searchParams,
}: {
  searchParams: Promise<{ family?: string; applied?: string; exitRequested?: string; exitWithdrawn?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { family: requestedFamilyId, applied, exitRequested, exitWithdrawn, error } = await searchParams;

  const [user, exitRequests] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.id },
      include: {
        familyMemberships: { include: { family: { include: { identity: true, campus: true } } } },
        familyApplications: { where: { status: "PENDING" }, include: { family: { include: { identity: true } } } },
      },
    }),
    listExitRequestsForMember(actor),
  ]);
  if (!user) return null;

  const activeMemberships = user.familyMemberships.filter((membership) => membership.status === "ACTIVE");
  const selectedMembership =
    activeMemberships.find((membership) => membership.familyId === requestedFamilyId) ?? activeMemberships[0] ?? null;
  const pendingApplication = user.familyApplications[0] ?? null;
  const familyExits = exitRequests.filter((request) => request.membershipType === "FAMILY");
  const pendingExitByMembership = new Map(familyExits.filter((request) => request.status === "PENDING").map((request) => [request.membershipId, request]));

  const [selectedFamily, forumFamily] = await Promise.all([
    selectedMembership
      ? prisma.campusFamily.findUnique({
          where: { id: selectedMembership.familyId },
          include: {
            identity: true,
            campus: true,
            headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
            memberships: {
              where: { status: "ACTIVE" },
              include: { user: { select: { id: true, name: true, department: true, academicLevel: true, photoFileId: true } } },
            },
            announcements: {
              where: {
                status: "PUBLISHED",
                OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
              },
              include: { files: { where: { visibility: { not: "QUARANTINED" } } } },
              orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
              take: 10,
            },
            programs: {
              where: { scope: "FAMILY", status: { in: ["SCHEDULED", "ONGOING"] } },
              orderBy: { startsAt: "asc" },
              take: 10,
            },
          },
        })
      : Promise.resolve(null),
    prisma.campusFamily.findFirst({
      where: { campusId: user.campusId ?? "none", academicLevel: user.academicLevel ?? "none", isActive: true },
      include: { identity: true },
    }),
  ]);

  const selectedMembers = selectedFamily
    ? [...selectedFamily.memberships].sort((a, b) => {
        const order = { HEAD: 0, EXECUTIVE: 1, MEMBER: 2 } as const;
        return order[a.role] - order[b.role] || a.user.name.localeCompare(b.user.name);
      })
    : [];
  const memberProfile = (membership: (typeof selectedMembers)[number]) => ({
    id: membership.user.id,
    name: membership.user.name,
    photoUrl: membership.user.photoFileId ? `/api/members/${membership.user.id}/photo` : null,
    roles: [roleLabel(membership.role)],
    department: membership.user.department,
    academicLevel: membership.user.academicLevel,
    isCurrentUser: membership.user.id === user.id,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="My forum"
        description="See every member of your forum. Forum membership follows your academic level and requires Forum Head approval. Forum reassignment is handled by authorized leadership."
      />
      {applied === "1" ? <Notice tone="success">Your forum application was sent to the Forum Head for review.</Notice> : null}
      {exitRequested === "1" ? <Notice tone="success">Your request to leave the forum was sent to the Forum Head for approval. You remain a member until it is approved.</Notice> : null}
      {exitWithdrawn === "1" ? <Notice tone="success">Your pending forum exit request was withdrawn.</Notice> : null}
      {error ? (
        <Notice tone="error">
          {error === "HEAD_MUST_BE_REPLACED"
            ? "You currently lead this forum. A replacement must be assigned before your exit can be requested."
            : error === "DUPLICATE_PENDING"
              ? "You already have a pending exit request for this forum membership."
              : `Could not complete the action (${error}).`}
        </Notice>
      ) : null}

      {activeMemberships.length > 1 ? (
        <div className="flex flex-wrap gap-2" role="tablist" aria-label="My forums">
          {activeMemberships.map((membership) => {
            const active = membership.familyId === selectedMembership?.familyId;
            return (
              <Link
                key={membership.id}
                href={`/families?family=${membership.familyId}`}
                role="tab"
                aria-selected={active}
                className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                  active
                    ? "bg-[var(--app-brand-solid)] text-white"
                    : "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:bg-[var(--app-brand-soft)]"
                }`}
              >
                {membership.family.identity.name}
              </Link>
            );
          })}
        </div>
      ) : null}

      {selectedFamily && selectedMembership ? (
        <>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Card
            title={`${selectedFamily.identity.name} forum members`}
            description={`${selectedMembers.length} active ${selectedMembers.length === 1 ? "member" : "members"} · ${selectedFamily.academicLevel}L forum`}
            action={selectedMembership.role === "HEAD" ? null : pendingExitByMembership.has(selectedMembership.id) ? (
              <form action={withdrawExitRequestAction}>
                <input type="hidden" name="requestId" value={pendingExitByMembership.get(selectedMembership.id)!.id} />
                <input type="hidden" name="returnTo" value="/families" />
                <PendingButton label="Withdraw exit request" pendingLabel="Withdrawing…" variant="plain" className="app-link-danger text-xs" />
              </form>
            ) : (
              <form action={leaveFamilyAction} className="flex flex-wrap items-center justify-end gap-1.5">
                <input type="hidden" name="membershipId" value={selectedMembership.id} />
                <input name="reason" placeholder="Reason (optional)" className="field h-8 w-36 py-1 text-[11px]" />
                <ConfirmSubmit
                  label="Request to leave"
                  confirmLabel="Submit request"
                  pendingLabel="Submitting…"
                  title="Request to leave this forum?"
                  description="The Forum Head will review your request. You stay a member until it is approved, and you can withdraw the request before then."
                  variant="warning"
                  className="app-link-danger text-xs"
                />
              </form>
            )}
          >
            {selectedMembers.length === 0 ? (
              <EmptyState message="No active forum members yet." />
            ) : (
              <div className="overflow-hidden rounded-lg border border-[var(--app-border)]">
                {selectedMembers.map((membership) => <PersonRow key={membership.id} member={memberProfile(membership)} href={`/directory/${membership.user.id}`} />)}
              </div>
            )}
          </Card>

          <Card title="Your forum" description="Your forum identity and current Forum Head.">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Forum</dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text)]">
                  {selectedFamily.identity.name}
                  {selectedFamily.identity.isPlaceholder ? " (name pending)" : ""}
                </dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Forum</dt>
                <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedFamily.academicLevel}L · {selectedFamily.campus.name} campus</dd>
              </div>
              {selectedFamily.description ? (
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">About</dt>
                  <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedFamily.description}</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Forum Head</dt>
                <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedFamily.headTerms[0]?.user.name ?? "Not yet appointed"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Your role</dt>
                <dd className="mt-0.5 text-[var(--app-text-secondary)]">{roleLabel(selectedMembership.role)}</dd>
              </div>
              {selectedFamily.academicLevel === "500" && selectedFamily.headTerms[0] ? (
                <p className="rounded-lg bg-[var(--app-brand-soft)] p-2 text-xs leading-5 text-[var(--app-brand-text)]">
                  The Forum Head also holds the FYB Cord designation. It is the same appointment.
                </p>
              ) : null}
              {pendingExitByMembership.get(selectedMembership.id) ? (
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Exit request</dt>
                  <dd className="mt-1 flex flex-wrap items-center gap-2 text-[var(--app-text-secondary)]">
                    <StatusBadge status="PENDING" />
                    <span className="text-[11px]">Awaiting the Forum Head.</span>
                  </dd>
                </div>
              ) : null}
            </dl>
          </Card>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <Card title="Forum announcements" description="Announcements published to this forum.">
            {selectedFamily.announcements.length === 0 ? <EmptyState message="No forum announcements yet." /> : (
              <div className="space-y-2">
                {selectedFamily.announcements.map((announcement) => (
                  <div key={announcement.id} className="rounded-lg border border-[var(--app-border)] p-3">
                    <p className="text-xs font-semibold text-[var(--app-text)]">{announcement.isPinned ? "Pinned · " : ""}{announcement.title}</p>
                    <p className="mt-1 line-clamp-3 text-[11px] text-[var(--app-text-muted)]">{announcement.body}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
          <Card title="Forum programs" description="Upcoming programs and activities for this forum.">
            {selectedFamily.programs.length === 0 ? <EmptyState message="No forum programs scheduled." /> : (
              <div className="space-y-2">
                {selectedFamily.programs.map((program) => (
                  <Link key={program.id} href={`/dashboard/programs/${program.id}`} className="block rounded-lg border border-[var(--app-border)] p-3 hover:bg-[var(--app-brand-soft)]">
                    <p className="text-xs font-semibold text-[var(--app-text)]">{program.title}</p>
                    <p className="mt-1 text-[11px] text-[var(--app-text-muted)]">{program.startsAt.toLocaleString("en-NG")}{program.venue ? ` · ${program.venue}` : ""}</p>
                  </Link>
                ))}
              </div>
            )}
          </Card>
        </div>
          </>
      ) : (
        <Card title="You have not joined your forum yet" description="Forum membership is tied to your academic level.">
          {pendingApplication ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
              Your application to <strong>{pendingApplication.family.identity.name}</strong> is awaiting Forum Head approval.
            </div>
          ) : forumFamily ? (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] p-3">
              <div>
                <p className="text-sm font-semibold text-[var(--app-text)]">{forumFamily.identity.name}</p>
                <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{forumFamily.academicLevel}L forum family</p>
              </div>
              <form action={applyToFamilyAction}>
                <input type="hidden" name="familyId" value={forumFamily.id} />
                <PendingButton label="Apply to my forum" pendingLabel="Applying…" className="px-3 py-2 text-xs" />
              </form>
            </div>
          ) : (
            <EmptyState message="Your forum family is not configured for this campus yet." />
          )}
        </Card>
      )}
    </div>
  );
}
