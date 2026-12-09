import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { PrayerRequestForm } from "@/components/public/PrayerRequestForm";
import { PHOTOS } from "@/content/media";
import { findCampusRowsAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Prayer Request",
  description: "Share a private prayer request with the authorised NIFES FUTMinna prayer team. No account is required.",
  path: "/prayer-request",
});

export default async function PrayerRequestPage() {
  const campuses = await findCampusRowsAcross((db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } }));
  const photo = PHOTOS.find((item) => item.key === "sourced-prayer") ?? PHOTOS.find((item) => item.key === "website-prayer")!;

  return (
    <>
      <div className="border-b border-[#111016]/10 bg-[#faf7f0]">
        <Container className="py-3">
          <PublicBackLink fallback="/" label="Home" />
        </Container>
      </div>
      <PageHero
        eyebrow="Prayer"
        title="We stand with you."
        intro="Share what is on your heart. No account is required, and your request is private by default."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 28%"
      />

      <section className="py-14 sm:py-20">
        <Container className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr] lg:gap-14">
          <div>
            <p className="eyebrow">How it works</p>
            <h2 className="display-tight mt-4 text-3xl text-[#111016] sm:text-4xl">A private request. A praying team.</h2>
            <div className="mt-7 space-y-5 text-sm leading-7 text-[#5c5661]">
              <p>
                Your request goes directly to the authorised Prayer Unit at the campus you select. It is not posted publicly, added to the gallery or shared in the member directory.
              </p>
              <p>
                If you provide an email address and agree to be contacted, a prayer-team member may reach out. Otherwise, your request is simply prayed over.
              </p>
              <p>
                Prayer requests are sensitive. Do not include emergency or urgent medical information; contact the appropriate emergency service instead.
              </p>
            </div>
            <div className="mt-8 rounded-2xl border border-[#111016]/15 bg-[#faf7f0] p-5">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#c2186f]">Weekly prayer meeting</p>
              <p className="mt-2 text-sm font-bold text-[#111016]">Tuesday · 7:00 PM</p>
              <p className="mt-1 text-xs leading-6 text-[#6c6570]">Chapel of Grace, Gidan Kwano and Bosso campuses.</p>
              <Link href="/contact" className="mt-4 inline-flex text-sm font-bold text-[#c2186f] hover:text-[#111016]">
                Need to speak with someone? Contact the fellowship →
              </Link>
            </div>
          </div>

          <PrayerRequestForm campuses={campuses.map((campus) => ({ key: campus.key, name: campus.name }))} />
        </Container>
      </section>
    </>
  );
}
