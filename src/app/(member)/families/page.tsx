import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";

export default async function FamiliesPage() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const user = await prisma.user.findUnique({ where: { id: actor.id }, include: { campus: true } });
  const items = await prisma.campusFamily.findMany({
    where: { campusId: user?.campusId ?? "none", isActive: true },
    include: { identity: true },
  });
  return (
    <div>
      <h1 className="text-xl font-bold capitalize">Families</h1>
      <p className="mt-1 text-sm text-slate-600">Campus-specific family groups. Membership requires head approval; your family never changes automatically with your level.</p>
      <div className="mt-4 space-y-3">
        {items.length === 0 ? <EmptyState message="No families configured for your campus yet." /> : items.map((i) => (
          <Card key={i.id} title={i.identity.name}><p className="text-sm text-slate-600">{i.description ?? ""}</p></Card>
        ))}
      </div>
    </div>
  );
}
