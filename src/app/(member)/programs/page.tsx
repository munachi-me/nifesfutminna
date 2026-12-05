import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";

/** Members see programs within their visibility scope (public + member). */
export default async function MemberPrograms() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const programs = await prisma.program.findMany({
    where: { visibility: "MEMBERS", status: { in: ["SCHEDULED", "ONGOING"] } },
    orderBy: { startsAt: "asc" },
    take: 50,
  });
  return (
    <div>
      <h1 className="text-xl font-bold">Programs</h1>
      <div className="mt-4 space-y-3">
        {programs.length === 0 ? <EmptyState message="No upcoming member programs." /> : programs.map((p) => (
          <Card key={p.id} title={p.title}>
            <p className="text-sm text-slate-600">{p.scope.toLowerCase()} · {p.startsAt.toISOString().slice(0, 16).replace("T", " ")} (Africa/Lagos display pending) · {p.requiresRegistration ? "registration required" : "open entry"}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
