import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { CAMPUS_PHOTOS } from "@/content/media";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";
import { getPublicCouncil } from "@/modules/leadership/public-council.service";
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
  const campuses = await prisma.campus.findMany({ orderBy: { name: "asc" } });
  const ordered = campuses.sort((a, b) => (a.key === "GK" ? -1 : b.key === "GK" ? 1 : 0));
  const councils = await getPublicCouncil(ordered.map((item) => item.id));
  const defaultCampus = ordered.some((item) => item.key.toLowerCase() === campus?.toLowerCase()) ? campus!.toUpperCase() : "GK";

  return (
    <>
      <PageHero
        eyebrow="Leadership"
        title="The people serving."
        intro="The current Main House Executive Council for each campus, including Unit Heads and the FYB Cord. Choose a campus to see its leadership. This page reads live from the database."
        imageSrc={CAMPUS_PHOTOS.GK.src}
        imageAlt={CAMPUS_PHOTOS.GK.alt}
        imagePosition="center 35%"
      />

      <div className="py-12 sm:py-16">
        <Container className="max-w-4xl">
          <CampusLeadershipTabs councils={councils} defaultCampus={defaultCampus} />
        </Container>
      </div>

      <section className="border-t border-[#111016]/15 bg-[#ece4d6] py-14 sm:py-20">
        <Container className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="eyebrow">Need to reach a leader?</p>
            <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Use the official channels.</h2>
            <p className="mt-3 max-w-xl text-sm leading-6 text-[#5c5661]">
              Contact details on this page are published for official fellowship enquiries. For general questions, use the contact page.
            </p>
          </div>
          <Link href="/contact" className="public-btn public-btn-dark">Contact the fellowship</Link>
        </Container>
      </section>
    </>
  );
}
