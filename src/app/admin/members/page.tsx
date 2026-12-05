import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, StatusBadge } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function AdminMembers() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const campusScopes = actor.assignments.filter((a) => a.scopeType === "SYSTEM" || a.scopeType === "CAMPUS" || a.scopeType === "CENTRAL");
  const isSystemScope = campusScopes.some((a) => a.scopeType === "SYSTEM");
  const campusIds = campusScopes.map((a) => a.campusId).filter((v): v is string => Boolean(v));
  const members = await prisma.user.findMany({
    where: isSystemScope ? {} : campusIds.length ? { campusId: { in: campusIds } } : { id: "none" },
    include: { campus: true },
    orderBy: { createdAt: "desc" },
    take: 100,
  });
  return (
    <div>
      <h1 className="text-xl font-bold">Members (scoped)</h1>
      <div className="mt-4 space-y-3">
        {members.length === 0 ? <EmptyState message="No members visible in your scope." /> : members.map((m) => (
          <Card key={m.id} title={m.name}>
            <p className="text-sm text-slate-600">{m.campus?.name ?? "—"} · {m.department ?? "—"} · {m.academicLevel ?? "—"}</p>
            <div className="mt-2"><StatusBadge status={m.status} /></div>
          </Card>
        ))}
      </div>
    </div>
  );
}
