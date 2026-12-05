import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";

export default async function Notifications() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const items = await prisma.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 50 });
  return (
    <div>
      <h1 className="text-xl font-bold">Notifications</h1>
      <div className="mt-4 space-y-3">
        {items.length === 0 ? <EmptyState message="No notifications yet." /> : items.map((n) => (
          <Card key={n.id} title={n.title}>
            <p className="text-sm text-slate-700">{n.body}</p>
            <p className="mt-1 text-xs text-slate-400">{n.category.toLowerCase()} · {n.createdAt.toISOString().slice(0, 16).replace("T", " ")}{n.readAt ? "" : " · unread"}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
