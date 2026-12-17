import Link from "next/link";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { PublicAnnouncementCard } from "@/components/public/PublicAnnouncementCard";
import { PublicReveal } from "@/components/public/PublicReveal";
import { PHOTOS } from "@/content/media";
import { findManyAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Announcements",
  description: "Public announcements from NIFES FUTMinna across Gidan Kwano and Bosso campuses.",
  path: "/announcements",
});

export default async function PublicAnnouncements() {
  const now = new Date();
  const announcements = await findManyAcross(
    (db) => db.announcement.findMany({
      where: {
        audience: "PUBLIC",
        status: "PUBLISHED",
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: { campus: true, files: { where: { visibility: "PUBLIC" } } },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 50,
    }),
    {
      sort: (a, b) => Number(b.isPinned) - Number(a.isPinned) || b.createdAt.getTime() - a.createdAt.getTime(),
      take: 50,
    },
  );
  const photo = PHOTOS.find((item) => item.key === "social-freshers-community")!;

  return (
    <>
      <PageHero
        eyebrow="Announcements"
        title="What you need to know."
        intro="Public notices from the fellowship. Campus, forum, unit and DCG updates live in the member area."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 45%"
      />

      <section className="py-12 sm:py-16">
        <Container>
          {announcements.length === 0 ? (
            <EmptyState
              title="No announcements at the moment."
              message="Check back soon for news and notices from the fellowship."
              action={<Link href="/login" className="public-link inline-flex text-sm">Member login →</Link>}
            />
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {announcements.map((announcement, index) => (
                <PublicReveal key={announcement.id} delay={(index % 3) * 70} className="h-full">
                  <PublicAnnouncementCard announcement={announcement} />
                </PublicReveal>
              ))}
            </div>
          )}
        </Container>
      </section>

      <section className="border-t border-[#111016]/15 bg-[#ece4d6] py-10 sm:py-14">
        <Container className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="eyebrow">Member updates</p>
            <h2 className="display-tight mt-2 text-2xl text-[#111016] sm:text-3xl">Campus, forum and unit notices.</h2>
          </div>
          <Link href="/login" className="public-btn public-btn-dark">Member login</Link>
        </Container>
      </section>
    </>
  );
}
