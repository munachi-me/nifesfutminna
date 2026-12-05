import { prisma } from "@/lib/db/client";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Campuses() {
  const campuses = await prisma.campus.findMany({
    include: { _count: { select: { members: true, units: true, campusFamilies: true } } },
    orderBy: { name: "asc" },
  });
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Our campuses</h1>
      <p className="text-sm text-slate-600">NIFES FUTMinna operates at Gidan Kwano (GK) and Bosso.</p>
      <div className="grid gap-4 sm:grid-cols-2">
        {campuses.map((campus) => (
          <Card key={campus.id} title={campus.name}>
            <p className="text-sm text-slate-600">
              {campus._count.members} members · {campus._count.units} units · {campus._count.campusFamilies} families
            </p>
            <a className="mt-3 inline-block text-sm text-[var(--nifes-blue)] hover:underline" href={`/campuses/${campus.key.toLowerCase()}`}>
              Open campus page →
            </a>
          </Card>
        ))}
      </div>
    </div>
  );
}
