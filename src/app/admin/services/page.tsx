import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function AdminServices() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const requests = await prisma.serviceRequest.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { serviceType: { include: { unit: true } } } });
  return (
    <div>
      <h1 className="text-xl font-bold">External service requests</h1>
      <div className="mt-4 space-y-3">
        {requests.length === 0 ? <EmptyState message="No service requests yet." /> : requests.map((r) => (
          <Card key={r.id} title={`${r.serviceType.name} — ${r.requesterName}`}>
            <p className="text-sm text-slate-600">{r.status.toLowerCase().replaceAll("_", " ")} · unit: {r.serviceType.unit.name} · {r.requesterEmail}</p>
            <p className="mt-1 text-sm">{r.details.slice(0, 200)}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
