import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { joinDcgAction } from "../../actions";
import { PendingButton } from "@/components/PendingButton";
import { Icon } from "@/components/dashboard/Icon";

function errorMessage(error: string): string {
  switch (error) {
    case "CAMPUS_MISMATCH":
      return "DCG is only available to GK campus members.";
    case "ALREADY_MEMBER":
      return "You are already an active member of that cell.";
    case "ALREADY_PENDING":
      return "Your request for that cell is already pending.";
    case "ALREADY_IN_CELL":
      return "You already belong to a DCG cell. Ask campus DCG leadership to transfer you before joining another.";
    case "GROUP_NOT_FOUND":
      return "That DCG cell is no longer available.";
    default:
      return `That DCG request could not be completed (${error}).`;
  }
}

export default async function DcgPage({
  searchParams,
}: {
  searchParams: Promise<{ requested?: string; left?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { requested, left, error } = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      campus: true,
      dcgMemberships: true,
      dcgFacilitatorAssignments: { where: { endedAt: null }, select: { dcgGroupId: true } },
    },
  });
  const groups = user?.campus?.key === "GK"
    ? await prisma.dcgGroup.findMany({
        where: { campusId: user.campusId ?? "none", isActive: true },
        include: {
          _count: { select: { memberships: { where: { status: "ACTIVE" } } } },
          facilitatorAssignments: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
        },
        orderBy: { name: "asc" },
      })
    : [];
  const membershipByGroup = new Map((user?.dcgMemberships ?? []).map((membership) => [membership.dcgGroupId, membership]));
  const facilitatorGroupIds = new Set(user?.dcgFacilitatorAssignments.map((assignment) => assignment.dcgGroupId) ?? []);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="Discipleship Care Group"
        description="DCG is campus-based and currently operates at GK campus only. Join a cell, follow its meetings and resources, and manage your cell if you are a facilitator."
      />
      {requested === "1" ? <Notice tone="success">Your request was sent to the cell facilitator for approval.</Notice> : null}
      {left === "1" ? <Notice tone="success">You left the DCG cell.</Notice> : null}
      {error ? <Notice tone="error">{errorMessage(error)}</Notice> : null}

      {user?.campus?.key !== "GK" ? (
        <div className="app-panel"><EmptyState message="DCG is not available on your campus." /></div>
      ) : groups.length === 0 ? (
        <div className="app-panel"><EmptyState title="No DCG cells yet" message="DCG cells will appear here once they are configured." /></div>
      ) : (
        <section className="app-panel" aria-label="DCG cells">
          <div className="app-panel-header">
            <div>
              <h2 className="app-panel-title">DCG cells</h2>
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Join the cell closest to your location. Membership needs facilitator approval.</p>
            </div>
            <span className="text-[10px] text-[var(--app-text-subtle)]">{groups.length} cells</span>
          </div>
          <ul>
            {groups.map((group) => {
              const membership = membershipByGroup.get(group.id);
              const isFacilitator = facilitatorGroupIds.has(group.id);
              return (
                <li key={group.id} className="app-list-row">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/dcg/${group.id}`} className="text-[13px] font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                        {group.name}
                      </Link>
                      {isFacilitator ? (
                        <span className="rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[var(--app-brand-text)]">
                          Facilitator
                        </span>
                      ) : null}
                      {membership?.status === "ACTIVE" ? (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-emerald-700">Member</span>
                      ) : membership?.status === "PENDING" ? (
                        <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-amber-700">Pending</span>
                      ) : null}
                    </div>
                    <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                      {[
                        group.location,
                        group.cellType === "OFF_CAMPUS" ? "Off campus" : "On campus",
                        `${group._count.memberships} member${group._count.memberships === 1 ? "" : "s"}`,
                        group.facilitatorAssignments[0]?.user.name ? `Facilitator: ${group.facilitatorAssignments[0].user.name}` : null,
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {membership?.status === "ACTIVE" || membership?.status === "PENDING" || isFacilitator ? (
                      <Link href={`/dcg/${group.id}`} className="btn-secondary px-2.5 py-1 text-[11px]">
                        <Icon name="eye" className="h-3 w-3" /> Open
                      </Link>
                    ) : (
                      <form action={joinDcgAction}>
                        <input type="hidden" name="groupId" value={group.id} />
                        <PendingButton label="Request to join" pendingLabel="Sending…" variant="secondary" className="px-2.5 py-1 text-[11px]" />
                      </form>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
