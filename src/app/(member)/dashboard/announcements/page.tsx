import { RichText } from "@/components/content/RichText";
import { getCurrentActor } from "@/lib/auth/server";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";

export default async function MemberAnnouncements() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const announcements = await listAnnouncementsForMember(actor.id);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Announcements"
        title="Stay in the loop"
        description="Updates published for your campus, unit, family or DCG audience."
      />
      <div className="space-y-3">
        {announcements.length === 0 ? <EmptyState message="No announcements for you yet." /> : announcements.map((announcement) => (
          <Card key={announcement.id} title={(announcement.isPinned ? "📌 " : "") + announcement.title}>
            <RichText value={announcement.body} />
            {announcement.files.length ? (
              <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                {announcement.files.map((file) => <li key={file.id}><a href={`/api/files/${file.id}`} target="_blank" rel="noreferrer" className="font-medium text-[var(--app-link)] hover:underline">{file.originalName}</a></li>)}
              </ul>
            ) : null}
            <p className="mt-2 text-xs text-slate-400">
              {announcement.audience.toLowerCase().replaceAll("_", " ")} · {announcement.createdAt.toISOString().slice(0, 10)}
            </p>
          </Card>
        ))}
      </div>
    </div>
  );
}
