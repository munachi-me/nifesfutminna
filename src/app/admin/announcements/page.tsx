import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { redirect } from "next/navigation";

export default async function AdminAnnouncements() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const items = await prisma.announcement.findMany({ orderBy: { createdAt: "desc" }, take: 50, include: { campus: true } });
  return (
    <div>
      <h1 className="text-xl font-bold">Announcements</h1>
      <div className="mt-4 space-y-3">
        {items.length === 0 ? <EmptyState message="No announcements yet." /> : items.map((a) => (
          <Card key={a.id} title={a.title}>
            <p className="text-sm text-slate-600">audience: {a.audience.toLowerCase().replaceAll("_", " ")}{a.campus ? ` · ${a.campus.name}` : ""} · {a.status.toLowerCase()}{a.isPinned ? " · pinned" : ""}</p>
          </Card>
        ))}
      </div>
    </div>
  );
}
