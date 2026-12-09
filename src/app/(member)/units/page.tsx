import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PersonRow } from "@/components/PersonRow";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { applyToUnitAction, leaveUnitAction, withdrawExitRequestAction, withdrawUnitApplicationAction } from "../actions";
import { listExitRequestsForMember } from "@/modules/membership-exit/exit.service";

function roleLabel(role: "MEMBER" | "EXECUTIVE" | "HEAD"): string {
  return role === "HEAD" ? "Unit Head" : role === "EXECUTIVE" ? "Executive" : "Member";
}

export default async function UnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ unit?: string; applied?: string; left?: string; withdrawn?: string; exitRequested?: string; exitWithdrawn?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { unit: requestedUnitId, applied, left, withdrawn, exitRequested, exitWithdrawn, error } = await searchParams;

  const [user, exitRequests] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.id },
      include: {
        unitMemberships: { include: { unit: true }, orderBy: { joinedAt: "asc" } },
        unitApplications: { where: { status: "PENDING" }, include: { unit: true } },
      },
    }),
    listExitRequestsForMember(actor),
  ]);
  if (!user) return null;

  const activeMemberships = user.unitMemberships.filter((membership) => membership.status === "ACTIVE");
  const selectedMembership =
    activeMemberships.find((membership) => membership.unitId === requestedUnitId) ?? activeMemberships[0] ?? null;
  const pendingByUnit = new Map(user.unitApplications.map((application) => [application.unitId, application]));
  const activeByUnit = new Set(activeMemberships.map((membership) => membership.unitId));
  const unitExits = exitRequests.filter((request) => request.membershipType === "UNIT");
  const pendingExitByMembership = new Map(unitExits.filter((request) => request.status === "PENDING").map((request) => [request.membershipId, request]));

  const [selectedUnit, campusUnits] = await Promise.all([
    selectedMembership
      ? prisma.unit.findUnique({
          where: { id: selectedMembership.unitId },
          include: {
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
              where: { scope: "UNIT", status: { in: ["SCHEDULED", "ONGOING"] } },
              orderBy: { startsAt: "asc" },
              take: 10,
            },
          },
        })
      : Promise.resolve(null),
    prisma.unit.findMany({
      where: { campusId: user.campusId ?? "none", isActive: true },
      include: { memberships: { where: { status: "ACTIVE" }, select: { id: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  const selectedMembers = selectedUnit
    ? [...selectedUnit.memberships].sort((a, b) => {
        const order = { HEAD: 0, EXECUTIVE: 1, MEMBER: 2 } as const;
        return order[a.role] - order[b.role] || a.user.name.localeCompare(b.user.name);
      })
    : [];
  const otherUnits = campusUnits.filter((unit) => !activeByUnit.has(unit.id));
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
        title={activeMemberships.length > 1 ? "My units" : "My unit"}
        description="See every member of your unit. If you belong to more than one unit, switch between them below. Unit membership requires Unit Head approval; a pending application never affects your general membership."
      />
      {applied === "1" ? <Notice tone="success">Your application was sent to the Unit Head for review.</Notice> : null}
      {left === "1" ? <Notice tone="success">You left the unit.</Notice> : null}
      {withdrawn === "1" ? <Notice tone="success">Your pending application was withdrawn.</Notice> : null}
      {exitRequested === "1" ? <Notice tone="success">Your request to leave the unit was sent to the Unit Head for approval. You remain a member until it is approved.</Notice> : null}
      {exitWithdrawn === "1" ? <Notice tone="success">Your pending exit request was withdrawn.</Notice> : null}
      {error ? (
        <Notice tone="error">
          {error === "HEAD_MUST_BE_REPLACED"
            ? "You currently lead this unit. A replacement must be assigned before your exit can be requested."
            : error === "DUPLICATE_PENDING"
              ? "You already have a pending exit request for this membership."
              : `Could not complete the action (${error}).`}
        </Notice>
      ) : null}

      {activeMemberships.length === 0 ? (
        <Card title="You have not joined a unit yet" description="Choose a unit below to apply. The Unit Head reviews each application.">
          <EmptyState message="No active unit membership." />
        </Card>
      ) : (
        <>
          {activeMemberships.length > 1 ? (
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="My units">
              {activeMemberships.map((membership) => {
                const active = membership.unitId === selectedMembership?.unitId;
                return (
                  <Link
                    key={membership.id}
                    href={`/units?unit=${membership.unitId}`}
                    role="tab"
                    aria-selected={active}
                    className={`rounded-full px-3.5 py-2 text-sm font-semibold transition ${
                      active
                        ? "bg-[var(--app-brand-solid)] text-white"
                        : "border border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:bg-[var(--app-brand-soft)]"
                    }`}
                  >
                    {membership.unit.name}
                  </Link>
                );
              })}
            </div>
          ) : null}

          {selectedUnit && selectedMembership ? (
            <>
            <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
              <Card
                title={`${selectedUnit.name} members`}
                description={`${selectedMembers.length} active ${selectedMembers.length === 1 ? "member" : "members"} · ${selectedUnit.headDesignation}${selectedUnit.alias ? ` · ${selectedUnit.alias}` : ""}`}
                action={selectedMembership.role === "HEAD" ? null : pendingExitByMembership.has(selectedMembership.id) ? (
                  <form action={withdrawExitRequestAction}>
                    <input type="hidden" name="requestId" value={pendingExitByMembership.get(selectedMembership.id)!.id} />
                    <input type="hidden" name="returnTo" value="/units" />
                    <PendingButton label="Withdraw exit request" pendingLabel="Withdrawing…" variant="plain" className="app-link-danger text-xs" />
                  </form>
                ) : (
                  <form action={leaveUnitAction} className="flex flex-wrap items-center justify-end gap-1.5">
                    <input type="hidden" name="membershipId" value={selectedMembership.id} />
                    <input name="reason" placeholder="Reason (optional)" className="field h-8 w-36 py-1 text-[11px]" />
                    <ConfirmSubmit
                      label="Request to leave"
                      confirmLabel="Submit request"
                      pendingLabel="Submitting…"
                      title="Request to leave this unit?"
                      description="The Unit Head will review your request. You stay a member until it is approved, and you can withdraw the request before then."
                      variant="warning"
                      className="app-link-danger text-xs"
                    />
                  </form>
                )}
              >
                {selectedMembers.length === 0 ? (
                  <EmptyState message="No active members yet." />
                ) : (
                  <div className="overflow-hidden rounded-lg border border-[var(--app-border)]">
                    {selectedMembers.map((membership) => <PersonRow key={membership.id} member={memberProfile(membership)} href={`/directory/${membership.user.id}`} />)}
                  </div>
                )}
              </Card>

              <Card title="Your membership" description="Your role and application status in this unit.">
                <dl className="space-y-3 text-sm">
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Role</dt>
                    <dd className="mt-0.5 font-semibold text-[var(--app-text)]">{roleLabel(selectedMembership.role)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Joined</dt>
                    <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedMembership.joinedAt.toLocaleDateString("en-NG")}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Campus</dt>
                    <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedUnit.campusId === user.campusId ? "Your campus" : "Other campus"}</dd>
                  </div>
                  {selectedUnit.description ? (
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">About</dt>
                      <dd className="mt-0.5 text-[var(--app-text-secondary)]">{selectedUnit.description}</dd>
                    </div>
                  ) : null}
                  {pendingExitByMembership.get(selectedMembership.id) ? (
                    <div>
                      <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Exit request</dt>
                      <dd className="mt-1 flex flex-wrap items-center gap-2 text-[var(--app-text-secondary)]">
                        <StatusBadge status="PENDING" />
                        <span className="text-[11px]">Awaiting the Unit Head.</span>
                      </dd>
                    </div>
                  ) : null}
                </dl>
              </Card>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <Card title="Unit announcements" description="Announcements published to this unit.">
                {selectedUnit.announcements.length === 0 ? <EmptyState message="No unit announcements yet." /> : (
                  <div className="space-y-2">
                    {selectedUnit.announcements.map((announcement) => (
                      <div key={announcement.id} className="rounded-lg border border-[var(--app-border)] p-3">
                        <p className="text-xs font-semibold text-[var(--app-text)]">{announcement.isPinned ? "Pinned · " : ""}{announcement.title}</p>
                        <p className="mt-1 line-clamp-3 text-[11px] text-[var(--app-text-muted)]">{announcement.body}</p>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
              <Card title="Unit programs" description="Upcoming programs and activities for this unit.">
                {selectedUnit.programs.length === 0 ? <EmptyState message="No unit programs scheduled." /> : (
                  <div className="space-y-2">
                    {selectedUnit.programs.map((program) => (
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
          ) : null}
        </>
      )}

      <Card title="Other units at your campus" description="You may belong to multiple units. Applying does not remove your existing memberships.">
        {otherUnits.length === 0 ? (
          <EmptyState message="You already belong to every active unit on your campus." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2">
            {otherUnits.map((unit) => {
              const pending = pendingByUnit.get(unit.id);
              return (
                <div key={unit.id} className="rounded-xl border border-[var(--app-border)] p-3">
                  <p className="text-sm font-semibold text-[var(--app-text)]">{unit.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                    {unit.headDesignation} · {unit.memberships.length} {unit.memberships.length === 1 ? "member" : "members"}
                  </p>
                  <div className="mt-3">
                    {pending ? (
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-amber-700">Application pending</span>
                        <form action={withdrawUnitApplicationAction}>
                          <input type="hidden" name="applicationId" value={pending.id} />
                          <PendingButton label="Withdraw" pendingLabel="Withdrawing…" variant="plain" className="app-link-action text-xs" />
                        </form>
                      </div>
                    ) : (
                      <form action={applyToUnitAction} className="flex items-end gap-2">
                        <input type="hidden" name="unitId" value={unit.id} />
                        <input name="note" placeholder="Optional note" className="field mt-0 min-w-0 flex-1 text-xs" />
                        <PendingButton label="Apply" pendingLabel="Applying…" className="px-3 py-2 text-xs" />
                      </form>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
