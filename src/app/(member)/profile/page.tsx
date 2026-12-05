import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, StatusBadge } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function Profile() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const user = await prisma.user.findUnique({ where: { id: actor.id }, include: { campus: true } });
  if (!user) redirect("/login");
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="text-xl font-bold">{user.name}</h1>
        <StatusBadge status={user.status} />
      </div>
      <Card title="Contact (private)">
        <p className="text-sm text-slate-600">{user.email} · {user.phone ?? "—"}</p>
        <p className="mt-1 text-xs text-slate-400">Your email and phone are never shown to other ordinary members.</p>
      </Card>
      <Card title="Academic">
        <p className="text-sm text-slate-600">{user.campus?.name ?? "—"} campus · {user.department ?? "—"} · {user.academicLevel ?? "—"} level · {user.location ?? "—"}</p>
        <p className="mt-1 text-xs text-slate-400">Level changes go through campus verification; your family never changes automatically.</p>
      </Card>
    </div>
  );
}
