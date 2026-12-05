import { getCurrentActor } from "@/lib/auth/server";
import { can } from "@/lib/rbac/authorize";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function AdminLeadership() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  if (!can(actor, "leadership:manage") && !can(actor, "roles:manage")) {
    return <EmptyState message="Leadership records are managed by authorized central/campus authorities and the Super Admin." />;
  }
  const [central, campusPositions] = await Promise.all([
    prisma.centralLeadershipPosition.findMany({ include: { assignments: { include: { user: true }, where: { effectiveUntil: null } } } }),
    prisma.campusLeadershipPosition.findMany({ include: { campus: true, assignments: { include: { user: true }, where: { effectiveUntil: null } } } }),
  ]);
  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Leadership records</h1>
      <p className="text-sm text-slate-600">Central President/Vice President are drawn from the two campus Presidents; the roster remains configurable (open owner decision).</p>
      {central.map((p) => (
        <Card key={p.id} title={p.title}>
          {p.assignments.length === 0 ? <EmptyState message="Unassigned" /> : p.assignments.map((a) => <p key={a.id} className="text-sm">{a.user.name} (from {a.effectiveFrom.toISOString().slice(0, 10)})</p>)}
        </Card>
      ))}
      {campusPositions.map((p) => (
        <Card key={p.id} title={`${p.title} — ${p.campus.name}`}>
          {p.assignments.length === 0 ? <EmptyState message="Unassigned" /> : p.assignments.map((a) => <p key={a.id} className="text-sm">{a.user.name} (from {a.effectiveFrom.toISOString().slice(0, 10)})</p>)}
        </Card>
      ))}
    </div>
  );
}
