import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { RichText } from "@/components/content/RichText";
import { Container } from "@/components/public/Container";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { findFirstAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";
import { attachmentSummaries } from "@/lib/content/attachments";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ announcementId: string }> }): Promise<Metadata> {
  const { announcementId } = await params;
  const announcement = await findFirstAcross((db) => db.announcement.findFirst({
    where: { id: announcementId, status: "PUBLISHED", audience: "PUBLIC" },
    select: { title: true },
  }));
  return pageMetadata({
    title: announcement?.title ?? "Announcement",
    description: announcement ? `${announcement.title} — a NIFES FUTMinna announcement.` : "A NIFES FUTMinna announcement.",
    path: `/announcements/${announcementId}`,
  });
}

export default async function PublicAnnouncementDetail({ params }: { params: Promise<{ announcementId: string }> }) {
  const { announcementId } = await params;
  const now = new Date();
  const announcement = await findFirstAcross((db) => db.announcement.findFirst({
    where: {
      id: announcementId,
      status: "PUBLISHED",
      audience: "PUBLIC",
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: { campus: true, files: { where: { visibility: "PUBLIC" } } },
  }));
  if (!announcement) notFound();

  return (
    <article className="py-12 sm:py-16">
      <Container className="relative max-w-3xl">
        <div className="absolute right-3 top-3 z-10 sm:right-5 sm:top-5">
          <PublicBackLink fallback="/announcements" label="All announcements" />
        </div>
        <div className="rounded-2xl border border-[#111016]/12 bg-[#faf7f0] p-5 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#c2186f]">
            <span>{announcement.campus?.name ?? "NIFES FUTMinna"}</span>
            <span className="text-[#8b8490]">·</span>
            <time className="text-[#6c6570]" dateTime={announcement.createdAt.toISOString()}>
              {announcement.createdAt.toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" })}
            </time>
            {announcement.isPinned ? <span className="rounded-full bg-[#f7dce9] px-2 py-0.5 text-[9px] text-[#a3145c]">Pinned</span> : null}
          </div>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.04] tracking-[-0.045em] text-[#111016] sm:text-5xl">{announcement.title}</h1>
          <div className="rich-text mt-7 border-t border-[#111016]/10 pt-6 text-[#3f3944]">
            <RichText value={announcement.body} className="rich-text text-sm leading-7 sm:text-base sm:leading-8" />
          </div>
          {announcement.files.length ? (
            <div className="mt-7 border-t border-[#111016]/10 pt-6">
              <h2 className="text-sm font-bold text-[#111016]">Attachments</h2>
              <div className="mt-3"><AttachmentGallery files={attachmentSummaries(announcement.files)} variant="full" tone="public" /></div>
            </div>
          ) : null}
        </div>
      </Container>
    </article>
  );
}
