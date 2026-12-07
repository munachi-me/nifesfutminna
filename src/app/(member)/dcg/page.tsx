import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { joinDcgAction } from "../actions";
import { PendingButton } from "@/components/PendingButton";

export default async function DcgPage({
  searchParams,
}: {
  searchParams: Promise<{ joined?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { joined, error } = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: { dcgMemberships: true, campus: true },
  });
  const groups = user?.campus?.key === "GK"
    ? await prisma.dcgGroup.findMany({
        where: { campusId: user.campusId ?? "none", isActive: true },
        include: { _count: { select: { memberships: true } } },
        orderBy: { name: "asc" },
      })
    : [];
  const joinedIds = new Set(user?.dcgMemberships.map((m) => m.dcgGroupId) ?? []);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Community"
        title="Discipleship Care Group"
        description="DCG is campus-based and currently operates at GK campus only."
      />
      {joined === "1" ? <Notice tone="success">You joined the DCG group.</Notice> : null}
      {error ? <Notice tone="error">Could not join ({error}).</Notice> : null}

      {user?.campus?.key !== "GK" ? (
        <div className="app-panel"><EmptyState message="DCG is not available on your campus." /></div>
      ) : groups.length === 0 ? (
        <div className="app-panel"><EmptyState title="No DCG cells yet" message="DCG cells will appear here once they are configured." /></div>
      ) : (
        <section className="app-panel" aria-label="DCG groups">
          <div className="app-panel-header">
            <div>
              <h2 className="app-panel-title">DCG cells</h2>
              <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Join the cell closest to your location.</p>
            </div>
            <span className="text-[10px] text-[var(--app-text-subtle)]">{groups.length} cells</span>
          </div>
          <ul>
            {groups.map((group) => (
              <li key={group.id} className="app-list-row">
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[var(--app-text)]">{group.name}</p>
                  <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                    {group.location ? `${group.location} · ` : ""}{group._count.memberships} member{group._count.memberships === 1 ? "" : "s"}
                  </p>
                </div>
                {joinedIds.has(group.id) ? (
                  <span className="text-[11px] font-semibold text-emerald-700">Member</span>
                ) : (
                  <form action={joinDcgAction}>
                    <input type="hidden" name="groupId" value={group.id} />
                    <PendingButton label="Join cell" pendingLabel="Joining…" variant="secondary" className="px-2.5 py-1 text-[11px]" />
                  </form>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
