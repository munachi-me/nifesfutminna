import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function AdminPrograms() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const programs = await prisma.program.findMany({ orderBy: { startsAt: "desc" }, take: 50, include: { campus: true, unit: true } });
  return (
    <div>
      <h1 className="text-xl font-bold">Programs</h1>
      <div className="mt-4 space-y-3">
        {programs.length === 0 ? <EmptyState message="No programs yet." /> : programs.map((p) => (
          <Card key={p.id} title={p.title}>
            <p className="text-sm text-slate-600">{p.scope.toLowerCase()} · {p.campus?.name ?? p.unit?.name ?? "—"} · {p.startsAt.toISOString().slice(0, 16).replace("T", " ")} · status: {p.status.toLowerCase()}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
