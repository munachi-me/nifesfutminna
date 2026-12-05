import { getCurrentActor } from "@/lib/auth/server";
import { Card, EmptyState } from "@/components/ui";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";

export default async function MemberAnnouncements() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const announcements = await listAnnouncementsForMember(actor.id);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Announcements</h1>
      <div className="space-y-3">
        {announcements.length === 0 ? <EmptyState message="No announcements for you yet." /> : announcements.map((announcement) => (
          <Card key={announcement.id} title={(announcement.isPinned ? "📌 " : "") + announcement.title}>
            <p className="whitespace-pre-line text-sm text-slate-700">{announcement.body}</p>
            <p className="mt-2 text-xs text-slate-400">
              {announcement.audience.toLowerCase().replaceAll("_", " ")} · {announcement.createdAt.toISOString().slice(0, 10)}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
