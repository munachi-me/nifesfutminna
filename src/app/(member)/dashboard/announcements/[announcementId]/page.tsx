import Link from "next/link";
import { notFound } from "next/navigation";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { RichText } from "@/components/content/RichText";
import { Icon } from "@/components/dashboard/Icon";
import { getCurrentActor } from "@/lib/auth/server";
import { getAnnouncementForMember } from "@/modules/announcements/announcement.service";
import { attachmentSummaries } from "@/lib/content/attachments";

export default async function MemberAnnouncementDetail({ params }: { params: Promise<{ announcementId: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { announcementId } = await params;
  const announcement = await getAnnouncementForMember(actor.id, announcementId);
  if (!announcement) notFound();

  const audience = announcement.unit?.name ?? announcement.family?.identity.name ?? announcement.dcgGroup?.name ?? announcement.campus?.name ?? "NIFES FUTMinna";

  return (
    <div className="space-y-4">
      <Link href="/dashboard/announcements" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-link)] hover:underline">
        <Icon name="arrowLeft" className="h-3.5 w-3.5" /> All announcements
      </Link>
      <article className="app-panel">
        <div className="app-panel-header">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">
            <span>{audience}</span>
            <span aria-hidden>·</span>
            <span>{announcement.audience.toLowerCase().replaceAll("_", " ")}</span>
            <span aria-hidden>·</span>
            <time dateTime={announcement.createdAt.toISOString()}>{announcement.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })}</time>
            {announcement.isPinned ? <span className="inline-flex items-center gap-1 rounded bg-[var(--app-brand-soft)] px-1.5 py-0.5 text-[var(--app-brand-text)]"><Icon name="pin" className="h-3 w-3" /> Pinned</span> : null}
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--app-text)] sm:text-2xl">{announcement.title}</h1>
          <div className="mt-4 text-sm leading-7 text-[var(--app-text-secondary)]">
            <RichText value={announcement.body} />
          </div>
          {announcement.files.length ? (
            <div className="mt-6 border-t border-[var(--app-border)] pt-5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Attachments</h2>
              <div className="mt-3">
                <AttachmentGallery files={attachmentSummaries(announcement.files)} variant="full" tone="app" />
              </div>
            </div>
          ) : null}
        </div>
      </article>
    </div>
  );
}
