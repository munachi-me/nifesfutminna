import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Campuses",
  description:
    "NIFES FUTMinna at Gidan Kwano (GK) and Bosso: two campus communities within one fellowship.",
  path: "/campuses",
});

export default async function Campuses() {
  const campuses = await prisma.campus.findMany({
    include: { _count: { select: { members: true, units: true, campusFamilies: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <>
      <PageHero
        eyebrow="Our campuses"
        title="One fellowship. Two campus communities."
        intro="NIFES FUTMinna operates at Gidan Kwano (GK) and Bosso. Each campus has its own Main House Executive Council, units, families, programmes and announcements, while sharing the same national vision and doctrinal basis."
      />

      <Section className="py-16 sm:py-24" eyebrow="Find your campus" title="The fellowship is closer than you think.">
        <div className="grid gap-6 lg:grid-cols-2">
          {campuses.map((campus) => (
            <Link key={campus.id} href={`/campuses/${campus.key.toLowerCase()}`} className="group relative overflow-hidden rounded-3xl bg-[#17162e] p-8 text-white transition hover:-translate-y-1 sm:p-10">
              <div className="pointer-events-none absolute -right-20 -top-16 h-64 w-64 rounded-full bg-[#c2186f]/25 blur-3xl" />
              <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">{campus.key} campus</p>
              <h2 className="relative mt-2 font-display text-4xl">{campus.name}</h2>
              <p className="relative mt-4 max-w-md text-sm leading-7 text-indigo-100/75">
                {campus.key === "GK"
                  ? "The Gidan Kwano community includes the fellowship's DCG expression. Campus leadership, units and families serve students across the GK campus."
                  : "The Bosso community is a full campus expression of NIFES FUTMinna, with its own leadership, units, families and fellowship rhythm."}
              </p>
              <div className="relative mt-6 flex flex-wrap gap-5 text-sm">
                {campus._count.members > 0 ? <span><strong className="text-xl">{campus._count.members}</strong> members</span> : null}
                <span><strong className="text-xl">{campus._count.units}</strong> units</span>
                <span><strong className="text-xl">{campus._count.campusFamilies}</strong> families</span>
              </div>
              <p className="relative mt-7 text-sm font-bold text-[#ff8fc4]">Open the {campus.key} page →</p>
            </Link>
          ))}
        </div>
        <p className="mt-6 text-xs leading-6 text-[#8a8175]">
          Member counts reflect records in the membership system and should not be treated as an audited statistic.
        </p>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-20">
        <Container>
          <div className="grid gap-8 md:grid-cols-3">
            <div>
              <p className="eyebrow">Shared</p>
              <h3 className="mt-2 font-display text-2xl text-[#17162e]">One vision</h3>
              <p className="mt-2 text-sm leading-7 text-[#625b6d]">Both campuses share the national NIFES vision, mission, values and doctrinal basis.</p>
            </div>
            <div>
              <p className="eyebrow">Local</p>
              <h3 className="mt-2 font-display text-2xl text-[#17162e]">Campus leadership</h3>
              <p className="mt-2 text-sm leading-7 text-[#625b6d]">Each campus has its own Main House Executive Council and campus-scoped administration.</p>
            </div>
            <div>
              <p className="eyebrow">Connected</p>
              <h3 className="mt-2 font-display text-2xl text-[#17162e]">One fellowship</h3>
              <p className="mt-2 text-sm leading-7 text-[#625b6d]">Public programmes and announcements can be shared, while restricted records remain campus-scoped.</p>
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
