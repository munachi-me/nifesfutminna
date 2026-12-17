import Link from "next/link";
import { AttachmentGallery, type AttachmentFile } from "@/components/content/AttachmentGallery";
import { richTextToPlainText } from "@/lib/content/rich-text";
import { attachmentSummaries } from "@/lib/content/attachments";

export interface PublicAnnouncementCardData {
  id: string;
  title: string;
  body: string;
  createdAt: Date;
  isPinned: boolean;
  campus: { name: string } | null;
  files: AttachmentFile[];
}

export function PublicAnnouncementCard({ announcement }: { announcement: PublicAnnouncementCardData }) {
  const documentCount = announcement.files.filter((file) => !file.mimeType.startsWith("image/")).length;
  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-2xl border border-[#111016]/12 bg-[#faf7f0] transition duration-300 hover:-translate-y-1 hover:border-[#c2186f]/35 hover:shadow-[0_24px_50px_-36px_rgba(17,16,22,0.45)]">
      {announcement.files.length ? (
        <div className="relative z-10 border-b border-[#111016]/10 p-2">
          <AttachmentGallery files={attachmentSummaries(announcement.files)} variant="card" tone="public" />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#c2186f]">{announcement.campus?.name ?? "NIFES FUTMinna"}</span>
          <span className="text-[10px] text-[#8b8490]">·</span>
          <time className="text-[10px] font-medium text-[#6c6570]" dateTime={announcement.createdAt.toISOString()}>
            {announcement.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" })}
          </time>
          {announcement.isPinned ? (
            <span className="rounded-full bg-[#f7dce9] px-2 py-0.5 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#a3145c]">Pinned</span>
          ) : null}
        </div>
        <h2 className="mt-1.5 font-display text-lg font-extrabold leading-tight tracking-[-0.03em] text-[#111016] transition group-hover:text-[#c2186f]">{announcement.title}</h2>
        <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[#5c5661]">{richTextToPlainText(announcement.body, 220)}</p>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#111016]/10 pt-3">
          <span className="text-[10px] font-semibold text-[#8b8490]">
            {documentCount ? `${documentCount} document${documentCount === 1 ? "" : "s"}` : "Update"}
          </span>
          <Link href={`/announcements/${announcement.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#c2186f] hover:text-[#111016] after:absolute after:inset-0 after:content-['']">
            Read update <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
