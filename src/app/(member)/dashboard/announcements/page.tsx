import { EmptyState, PageHeader } from "@/components/ui";
import { AnnouncementRow } from "@/components/announcements/AnnouncementRow";
import { getCurrentActor } from "@/lib/auth/server";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";

export default async function MemberAnnouncements() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const announcements = await listAnnouncementsForMember(actor.id);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Announcements"
        title="Updates"
        description="Announcements published for your campus, forum, unit or DCG audience."
      />
      {announcements.length === 0 ? (
        <EmptyState title="No announcements yet" message="Updates for your audience will appear here." />
      ) : (
        <section className="app-panel overflow-hidden" aria-label="Announcement feed">
          <div className="app-panel-header">
            <p className="app-panel-title">Latest updates</p>
            <span className="text-[10px] text-[var(--app-text-subtle)]">{announcements.length} announcement{announcements.length === 1 ? "" : "s"}</span>
          </div>
          <ul>
            {announcements.map((announcement) => (
              <li key={announcement.id}>
                <AnnouncementRow announcement={announcement} href={`/dashboard/announcements/${announcement.id}`} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
