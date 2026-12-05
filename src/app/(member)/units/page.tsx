import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";

export default async function UnitsPage() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const user = await prisma.user.findUnique({ where: { id: actor.id }, include: { campus: true } });
  const items = await prisma.unit.findMany({ where: { campusId: user?.campusId ?? "none", isActive: true } });
  return (
    <div>
      <h1 className="text-xl font-bold capitalize">Units</h1>
      <p className="mt-1 text-sm text-slate-600">Apply to units; the unit head reviews applications. You may join multiple units.</p>
      <div className="mt-4 space-y-3">
        {items.length === 0 ? <EmptyState message="No units configured for your campus yet." /> : items.map((i) => (
          <Card key={i.id} title={i.name}><p className="text-sm text-slate-600">{i.description ?? ""}</p></Card>
        ))}
      </div>
    </div>
  );
}
