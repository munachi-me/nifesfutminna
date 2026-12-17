import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { Icon } from "@/components/dashboard/Icon";

export default async function DcgPage() {
  const actor = await getCurrentActor();
  if (!actor) return null;

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      campus: true,
      dcgMemberships: { include: { dcgGroup: true }, orderBy: { joinedAt: "desc" } },
      dcgFacilitatorAssignments: {
        where: { endedAt: null },
        include: { dcgGroup: true },
      },
    },
  });
  if (!user) return null;

  const active = user.dcgMemberships.filter((membership) => membership.status === "ACTIVE");
  const pending = user.dcgMemberships.filter((membership) => membership.status === "PENDING");
  const facilitatorGroupIds = new Set(user.dcgFacilitatorAssignments.map((assignment) => assignment.dcgGroupId));
  const canJoin = user.campus?.key === "GK" && active.length === 0;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="My DCG"
        description="Your Discipleship Care Group membership and cell information."
        actions={
          canJoin ? (
            <Link href="/dcg/find" className="btn-primary text-xs">
              <Icon name="plus" className="h-3.5 w-3.5" /> Join DCG
            </Link>
          ) : null
        }
      />

      {user.campus?.key !== "GK" ? (
        <Card title="DCG availability">
          <EmptyState message="DCG currently operates at GK campus only." />
        </Card>
      ) : active.length === 0 && pending.length === 0 ? (
        <Card title="You have not joined a DCG cell yet" description="Open “Join DCG” to see available cells at GK campus. Membership needs facilitator approval.">
          <EmptyState message="No active or pending DCG membership." />
        </Card>
      ) : (
        <>
          {active.length > 1 ? (
            <Notice tone="warning">You have more than one active DCG membership. Ask campus DCG leadership to transfer you to one cell.</Notice>
          ) : null}
          {pending.length > 0 ? (
            <Notice tone="info">
              {pending.length === 1 ? "One DCG request is" : `${pending.length} DCG requests are`} waiting for facilitator approval.
            </Notice>
          ) : null}
          <div className="grid gap-3 md:grid-cols-2">
            {user.dcgMemberships.map((membership) => {
              const group = membership.dcgGroup;
              const facilitator = facilitatorGroupIds.has(group.id);
              return (
                <Card key={membership.id} title={group.name} description={[group.locationName ?? group.location, group.meetingSchedule].filter(Boolean).join(" · ") || "Location and meeting time not set."}>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={membership.status} />
                    {facilitator ? <span className="rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.08em] text-[var(--app-brand-text)]">Facilitator</span> : null}
                    <Link href={`/dcg/${group.id}`} className="btn-secondary ml-auto text-xs">
                      <Icon name="eye" className="h-3.5 w-3.5" /> Open cell
                    </Link>
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
