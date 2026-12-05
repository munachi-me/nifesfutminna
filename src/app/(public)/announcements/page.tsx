import { RichText } from "@/components/content/RichText";
import Link from "next/link";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { PHOTOS } from "@/content/media";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Announcements",
  description: "Public announcements from NIFES FUTMinna across Gidan Kwano and Bosso campuses.",
  path: "/announcements",
});

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Africa/Lagos",
  }).format(date);
}

export default async function PublicAnnouncements() {
  const now = new Date();
  const announcements = await prisma.announcement.findMany({
    where: {
      audience: "PUBLIC",
      status: "PUBLISHED",
      OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
    },
    include: { campus: true, files: { where: { visibility: "PUBLIC" } } },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 50,
  });
  const photo = PHOTOS.find((item) => item.key === "community")!;

  return (
    <>
      <PageHero
        eyebrow="Announcements"
        title="What you need to know."
        intro="Public notices from the fellowship. Campus, unit, family and DCG updates live in the member area."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 45%"
      />

      <section className="py-16 sm:py-24">
        <Container>
          {announcements.length === 0 ? (
            <EmptyState
              title="No announcements at the moment."
              message="Check back soon for news and notices from the fellowship."
              action={<Link href="/login" className="public-link inline-flex text-sm">Member login →</Link>}
            />
          ) : (
            <div className="border-t border-[#111016]/15">
              {announcements.map((announcement) => (
                <article key={announcement.id} className="grid gap-4 border-b border-[#111016]/15 py-7 sm:grid-cols-[11rem_1fr] sm:gap-8">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#c2186f]">{announcement.campus?.name ?? "NIFES FUTMinna"}</p>
                    <time className="mt-1 block text-xs text-[#6c6570]" dateTime={announcement.createdAt.toISOString()}>{formatDate(announcement.createdAt)}</time>
                    {announcement.isPinned ? (
                      <span className="mt-2 inline-block rounded-full bg-[#f7dce9] px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#a3145c]">Pinned</span>
                    ) : null}
                  </div>
                  <div>
                    <h2 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[#111016] sm:text-3xl">{announcement.title}</h2>
                    <div className="mt-3 text-[#5c5661]"><RichText value={announcement.body} className="rich-text text-sm leading-7 sm:text-base sm:leading-8" /></div>
                    {announcement.files.length ? (
                      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm">
                        {announcement.files.map((file) => <li key={file.id}><a href={`/api/files/${file.id}`} target="_blank" rel="noreferrer" className="public-link">{file.originalName}</a></li>)}
                      </ul>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>

      <section className="border-t border-[#111016]/15 bg-[#ece4d6] py-14">
        <Container className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="eyebrow">Member updates</p>
            <h2 className="display-tight mt-2 text-3xl text-[#111016]">Campus, unit and family notices.</h2>
          </div>
          <Link href="/login" className="public-btn public-btn-dark">Member login</Link>
        </Container>
      </section>
    </>
  );
}
