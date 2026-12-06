import Link from "next/link";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { CAMPUS_PHOTOS } from "@/content/media";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";
import { getPublicCouncil } from "@/modules/leadership/public-council.service";
import { MemberProfileCard } from "@/components/MemberProfileCard";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Leadership",
  description: "Meet the current Main House Executive Councils at NIFES FUTMinna GK and Bosso campuses.",
  path: "/leadership",
});

export default async function LeadershipPage() {
  const campuses = await prisma.campus.findMany({ orderBy: { name: "asc" } });
  const ordered = campuses.sort((a, b) => (a.key === "GK" ? -1 : b.key === "GK" ? 1 : 0));
  const councils = await getPublicCouncil(ordered.map((campus) => campus.id));

  return (
    <>
      <PageHero
        eyebrow="Leadership"
        title="The people serving."
        intro="The current Main House Executive Councils for the GK and Bosso campuses, including Unit Heads and the FYB Cord. This page reads live from the database, so leadership changes appear here immediately."
        imageSrc={CAMPUS_PHOTOS.GK.src}
        imageAlt={CAMPUS_PHOTOS.GK.alt}
        imagePosition="center 35%"
      />

      <section className="border-b border-[#111016]/15 bg-[#faf7f0]">
        <Container className="flex flex-wrap items-center gap-3 py-5 text-sm">
          <span className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#6c6570]">Jump to</span>
          {ordered.map((campus) => (
            <a
              key={campus.id}
              href={`#${campus.key.toLowerCase()}`}
              className="rounded-full border border-[#111016]/20 px-3 py-1.5 font-semibold text-[#111016] transition hover:border-[#c2186f] hover:text-[#c2186f]"
            >
              {campus.key} campus
            </a>
          ))}
        </Container>
      </section>

      <div className="py-16 sm:py-20">
        <Container className="space-y-20">
          {councils.map((council) => (
            <section key={council.campus.id} id={council.campus.key.toLowerCase()} className="scroll-mt-24">
              <div className="flex flex-col gap-4 border-b border-[#111016]/15 pb-6 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="eyebrow">{council.campus.key} campus</p>
                  <h2 className="display-tight mt-3 text-4xl text-[#111016] sm:text-5xl">{council.campus.name}</h2>
                </div>
                <Link href={`/campuses/${council.campus.key.toLowerCase()}`} className="text-sm font-bold text-[#c2186f] hover:underline">
                  Explore {council.campus.key === "GK" ? "GK" : council.campus.name} campus →
                </Link>
              </div>

              {council.members.length === 0 ? (
                <EmptyState compact title="Council details will be shared soon." message="Current leadership records are being updated." />
              ) : (
                <div className="mt-8 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                  {council.members.map((member) => (
                    <MemberProfileCard
                      key={member.userId}
                      variant="leadership"
                      member={{
                        id: member.userId,
                        name: member.name,
                        photoUrl: member.photoUrl,
                        roles: member.positions,
                        department: member.department,
                        academicLevel: member.academicLevel,
                        phone: member.phone,
                        email: member.email,
                      }}
                    />
                  ))}
                </div>
              )}
            </section>
          ))}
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
