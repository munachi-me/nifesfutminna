import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { can } from "@/lib/rbac/authorize";
import { createDcgGroupAction } from "@/app/admin/actions";

export default async function AdminDcg({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const { created, error } = await searchParams;
  const gk = await prisma.campus.findUnique({ where: { key: "GK" } });
  if (!gk) return <EmptyState message="GK campus is not configured." />;
  const allowed = can(actor, "dcg:manage", { campusId: gk.id }) || can(actor, "system:manage");
  if (!allowed) return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have DCG management access.</p>;

  const groups = await prisma.dcgGroup.findMany({
    where: { campusId: gk.id },
    include: { _count: { select: { memberships: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">DCG administration</h1>
        <p className="mt-1 text-sm text-slate-600">DCG is campus-based and currently operates at GK campus only.</p>
      </div>
      {created ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">DCG group saved.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Action failed ({error}).</p> : null}

      <Card title="Create or update a DCG cell">
        <form action={createDcgGroupAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="campusId" value={gk.id} />
          <label className="text-sm">
            Name
            <input name="name" required className="mt-1 rounded-md border border-slate-300 p-2 text-sm" />
          </label>
          <label className="text-sm">
            Location
            <input name="location" className="mt-1 rounded-md border border-slate-300 p-2 text-sm" />
          </label>
          <button className="rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm text-white">Save</button>
        </form>
      </Card>

      <Card title="DCG cells">
        {groups.length === 0 ? <EmptyState message="No DCG cells configured." /> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {groups.map((group) => (
              <li key={group.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>{group.name}{group.location ? ` — ${group.location}` : ""}</span>
                <span className="text-xs text-slate-500">{group._count.memberships} members · {group.isActive ? "active" : "inactive"}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
