import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { joinDcgAction } from "../actions";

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
        <EmptyState message="DCG is not available on your campus." />
      ) : groups.length === 0 ? (
        <EmptyState message="No DCG cells configured yet." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <Card key={group.id} title={group.name}>
              <p className="text-sm text-[var(--app-text-muted)]">
                {group.location ? `${group.location} · ` : ""}{group._count.memberships} members
              </p>
              <div className="mt-3 text-sm">
                {joinedIds.has(group.id) ? <span className="text-green-700">Member</span> : (
                  <form action={joinDcgAction}>
                    <input type="hidden" name="groupId" value={group.id} />
                    <button className="btn-primary px-3 py-2 text-xs">Join cell</button>
                  </form>
                )}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
