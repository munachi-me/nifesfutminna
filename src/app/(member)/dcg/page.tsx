import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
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
    <div className="space-y-4">
      <h1 className="text-xl font-bold">DCG</h1>
      <p className="text-sm text-slate-600">DCG is campus-based and currently operates at GK campus only.</p>
      {joined ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">You joined the DCG cell.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Could not join ({error}).</p> : null}
      {user?.campus?.key !== "GK" ? (
        <EmptyState message="DCG is not available on your campus." />
      ) : groups.length === 0 ? (
        <EmptyState message="No DCG cells configured yet." />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {groups.map((group) => (
            <Card key={group.id} title={group.name}>
              <p className="text-sm text-slate-600">
                {group.location ? `${group.location} · ` : ""}{group._count.memberships} members
              </p>
              <div className="mt-3 text-sm">
                {joinedIds.has(group.id) ? <span className="text-green-700">Member</span> : (
                  <form action={joinDcgAction}>
                    <input type="hidden" name="groupId" value={group.id} />
                    <button className="rounded-md bg-[var(--nifes-blue)] px-3 py-1.5 text-xs font-medium text-white">Join cell</button>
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
