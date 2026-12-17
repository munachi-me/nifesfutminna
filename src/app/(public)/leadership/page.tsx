import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { PHOTOS } from "@/content/media";
import { findManyAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";
import { getPublicCouncilForCampuses } from "@/modules/leadership/public-council.service";
import { CampusLeadershipTabs } from "@/components/public/CampusLeadershipTabs";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Leadership",
  description: "Meet the current Main House Executive Councils at NIFES FUTMinna GK and Bosso campuses.",
  path: "/leadership",
});

export default async function LeadershipPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string }>;
}) {
  const { campus } = await searchParams;
  const hero = PHOTOS.find((photo) => photo.key === "social-freshers-men")!;
  const campuses = await findManyAcross(
    (db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } }),
    { dedupeBy: (campus) => campus.key, sort: (a, b) => a.sortOrder - b.sortOrder },
  );
  const councils = await getPublicCouncilForCampuses(campuses);
  const defaultCampus = campuses.some((item) => item.key.toLowerCase() === campus?.toLowerCase()) ? campus!.toUpperCase() : "GK";

  return (
    <>
      <PageHero
        eyebrow="Leadership"
        title="The people serving."
        intro="The current Main House Executive Council for each campus, including Unit Heads and the FYB Cord. Choose a campus to see its leadership. This page reads live from the database."
        imageSrc={hero.src}
        imageAlt={hero.alt}
        imagePosition="center 30%"
      />

      <div className="py-8 sm:py-12">
        <Container className="max-w-6xl">
          <CampusLeadershipTabs councils={councils} defaultCampus={defaultCampus} />
        </Container>
      </div>

      <section className="border-t border-[#111016]/15 bg-[#ece4d6] py-10 sm:py-14">
        <Container className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow">Need to reach a leader?</p>
            <h2 className="display-tight mt-2 text-2xl text-[#111016] sm:text-3xl">Use the official channels.</h2>
            <p className="mt-2 max-w-xl text-xs leading-5 text-[#5c5661]">
              Call, WhatsApp or email actions appear only where a leader has shared contact details. For general enquiries, use the contact page.
            </p>
          </div>
          <Link href="/contact" className="public-btn public-btn-dark">Contact the fellowship</Link>
        </Container>
      </section>
    </>
  );
}
