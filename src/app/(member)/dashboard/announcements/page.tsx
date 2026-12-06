import { RichText } from "@/components/content/RichText";
import { EmptyState, PageHeader } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { richTextToPlainText } from "@/lib/content/rich-text";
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
        <section className="app-panel" aria-label="Announcement feed">
          {announcements.map((announcement) => {
            const preview = richTextToPlainText(announcement.body, 260);
            const isLong = announcement.body.length > preview.length;
            return (
              <article key={announcement.id} className="app-feed-item">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[10px] text-[var(--app-text-subtle)]">
                  <span className="font-semibold uppercase tracking-wide text-[var(--app-text-muted)]">NIFES FUTMinna</span>
                  <span aria-hidden>·</span>
                  <span>{audienceLabel(announcement.audience)}</span>
                  <span aria-hidden>·</span>
                  <time dateTime={announcement.createdAt.toISOString()}>
                    {announcement.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" })}
                  </time>
                  {announcement.isPinned ? (
                    <span className="rounded border border-[var(--app-border)] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--app-text-muted)]">Pinned</span>
                  ) : null}
                </div>
                <h2 className="mt-1.5 text-[15px] font-semibold leading-6 text-[var(--app-text)]">{announcement.title}</h2>
                {isLong ? (
                  <>
                    <p className="mt-1 text-xs leading-5 text-[var(--app-text-muted)]">{preview}…</p>
                    <details className="mt-2 group">
                      <summary className="cursor-pointer list-none text-[11px] font-semibold text-[var(--app-link)] hover:underline">Read full announcement</summary>
                      <div className="mt-3 text-sm leading-6 text-[var(--app-text-secondary)]"><RichText value={announcement.body} /></div>
                    </details>
                  </>
                ) : (
                  <div className="mt-2 text-sm leading-6 text-[var(--app-text-secondary)]"><RichText value={announcement.body} /></div>
                )}
                {announcement.files.length ? (
                  <ul className="mt-2 flex flex-wrap gap-2">
                    {announcement.files.map((file) => (
                      <li key={file.id}>
                        <a href={`/api/files/${file.id}`} target="_blank" rel="noreferrer" className="inline-flex rounded-md border border-[var(--app-border)] px-2 py-1 text-[11px] font-medium text-[var(--app-link)] hover:bg-[var(--app-surface-muted)]">
                          {file.originalName}
                        </a>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
