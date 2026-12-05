import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Announcements",
  description:
    "Public announcements from NIFES FUTMinna across Gidan Kwano and Bosso campuses.",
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
    include: { campus: true },
    orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
    take: 50,
  });

  return (
    <>
      <PageHero
        eyebrow="Announcements"
        title="What the fellowship wants you to know."
        intro="Only announcements explicitly published to a public audience appear here. Campus, unit, family and DCG announcements remain in the member area."
      />

      <Section className="py-16 sm:py-24" eyebrow="Public notices" title="Latest announcements.">
        {announcements.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#c9bda9] bg-white/60 p-8">
            <p className="font-display text-2xl text-[#17162e]">No public announcements are currently published.</p>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-[#625b6d]">
              When an authorised leader publishes a public notice, it will appear here. Members can sign in for campus
              and unit updates.
            </p>
            <Link href="/login" className="public-link mt-4 inline-flex text-sm">Member login →</Link>
          </div>
        ) : (
          <div className="border-t border-[#dcd2c2]">
            {announcements.map((announcement) => (
              <article key={announcement.id} className="grid gap-4 border-b border-[#dcd2c2] py-7 sm:grid-cols-[12rem_1fr] sm:gap-8">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.14em] text-[#c2186f]">{announcement.campus?.name ?? "NIFES FUTMinna"}</p>
                  <time className="mt-1 block text-xs text-[#8a8175]" dateTime={announcement.createdAt.toISOString()}>{formatDate(announcement.createdAt)}</time>
                  {announcement.isPinned ? <span className="mt-2 inline-block rounded-full bg-[#f7dce9] px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-[#a3145c]">Pinned</span> : null}
                </div>
                <div>
                  <h2 className="font-display text-2xl text-[#17162e] sm:text-3xl">{announcement.title}</h2>
                  <p className="mt-3 whitespace-pre-line text-sm leading-7 text-[#625b6d] sm:text-base sm:leading-8">{announcement.body}</p>
                </div>
              </article>
            ))}
          </div>
        )}
      </Section>

      <section className="border-t border-[#e0d6c6] bg-[#fbf7ef] py-14">
        <Container className="flex flex-col items-start justify-between gap-6 sm:flex-row sm:items-center">
          <div>
            <p className="eyebrow">Member updates</p>
            <h2 className="mt-2 font-display text-3xl text-[#17162e]">Campus, unit and family notices.</h2>
            <p className="mt-2 text-sm leading-7 text-[#625b6d]">Sign in to see announcements scoped to your memberships.</p>
          </div>
          <Link href="/login" className="rounded-full bg-[#17162e] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#c2186f]">Member login</Link>
        </Container>
      </section>
    </>
  );
}
