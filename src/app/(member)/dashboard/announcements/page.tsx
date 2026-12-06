import Link from "next/link";
import { EmptyState, PageHeader } from "@/components/ui";
import { Icon } from "@/components/dashboard/Icon";
import { getCurrentActor } from "@/lib/auth/server";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";

function audienceLabel(audience: string): string {
  return audience.toLowerCase().replaceAll("_", " ");
}

export default async function MemberAnnouncements() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const announcements = await listAnnouncementsForMember(actor.id);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Announcements"
        title="Updates"
        description="Announcements published for your campus, unit, family or DCG audience."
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
            {announcements.map((announcement) => {
              const documentCount = announcement.files.filter((file) => !file.mimeType.startsWith("image/")).length;
              return (
                <li key={announcement.id}>
                  <Link
                    href={`/dashboard/announcements/${announcement.id}`}
                    className="app-announcement-row group"
                    aria-label={`Open announcement: ${announcement.title}`}
                  >
                    {announcement.isPinned ? (
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-[var(--app-brand-soft)] text-[var(--app-brand-text)]" title="Pinned announcement">
                        <Icon name="pin" className="h-3 w-3" />
                      </span>
                    ) : (
                      <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-[var(--app-text-subtle)]" aria-hidden />
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] font-medium text-[var(--app-text)] group-hover:text-[var(--app-link)]">{announcement.title}</span>
                      <span className="mt-0.5 flex items-center gap-1.5 text-[10px] text-[var(--app-text-subtle)] sm:hidden">
                        <time dateTime={announcement.createdAt.toISOString()}>{announcement.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" })}</time>
                        <span aria-hidden>·</span>
                        <span>{audienceLabel(announcement.audience)}</span>
                      </span>
                    </span>
                    {announcement.files.length ? (
                      <span className="hidden items-center gap-1 text-[10px] font-medium text-[var(--app-text-muted)] sm:inline-flex" title={`${announcement.files.length} attachment${announcement.files.length === 1 ? "" : "s"}`}>
                        <Icon name="paperclip" className="h-3 w-3" />
                        {announcement.files.length}
                      </span>
                    ) : null}
                    {documentCount ? (
                      <span className="hidden text-[10px] font-medium text-[var(--app-text-subtle)] md:inline">{documentCount} doc{documentCount === 1 ? "" : "s"}</span>
                    ) : null}
                    <time className="hidden shrink-0 text-[10px] font-medium text-[var(--app-text-subtle)] sm:block" dateTime={announcement.createdAt.toISOString()}>
                      {announcement.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", timeZone: "Africa/Lagos" })}
                    </time>
                    <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-[var(--app-text-subtle)] transition group-hover:bg-[var(--app-surface-muted)] group-hover:text-[var(--app-text)]" aria-hidden>
                      <Icon name="arrowRight" className="h-3.5 w-3.5" />
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
