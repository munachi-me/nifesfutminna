import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { WEEKLY_RHYTHM } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Fellowship Life",
  description:
    "Worship, prayer, Bible study, units, families and discipleship groups at NIFES FUTMinna.",
  path: "/fellowship",
});

export default function FellowshipPage() {
  return (
    <>
      <PageHero
        eyebrow="Fellowship life"
        title="A community where faith becomes visible."
        intro="Fellowship life at NIFES FUTMinna is made up of worship, prayer, Bible study, serving teams, cohort families and smaller discipleship groups. It is where teaching becomes practice and strangers become family."
      />

      <Section className="py-16 sm:py-24" eyebrow="Weekly rhythm" title="What gathering looks like.">
        <div className="grid gap-8 md:grid-cols-3">
          {WEEKLY_RHYTHM.map((item, index) => (
            <div key={item.title} className="border-t border-[#dcd2c2] pt-5">
              <span className="font-display text-2xl text-[#c2186f]">0{index + 1}</span>
              <h3 className="mt-2 font-display text-2xl text-[#17162e]">{item.title}</h3>
              <p className="mt-2 text-sm leading-7 text-[#625b6d]">{item.body}</p>
            </div>
          ))}
        </div>
        <p className="mt-8 text-xs leading-6 text-[#8a8175]">
          Current meeting times and venues should be confirmed with campus leadership. The times previously published
          on the chapter&apos;s old website are not repeated here as a guarantee.
        </p>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="grid gap-6 lg:grid-cols-3">
            <Link href="/fellowship/units" className="group rounded-2xl bg-white p-7 transition hover:-translate-y-1">
              <p className="eyebrow">Serve</p>
              <h2 className="mt-2 font-display text-3xl text-[#17162e]">Units</h2>
              <p className="mt-3 text-sm leading-7 text-[#625b6d]">
                Nine serving teams, from Prayer and Bible Study to Choir, Media, Evangelism and Drama. Unit membership
                is campus-specific and requires the Unit Head&apos;s approval.
              </p>
              <p className="mt-5 text-sm font-bold text-[#c2186f]">Explore the units →</p>
            </Link>
            <Link href="/fellowship/families" className="group rounded-2xl bg-white p-7 transition hover:-translate-y-1">
              <p className="eyebrow">Belong</p>
              <h2 className="mt-2 font-display text-3xl text-[#17162e]">Families</h2>
              <p className="mt-3 text-sm leading-7 text-[#625b6d]">
                Cohort-based family groups — Parah, Rehoboth, Glory, Beacon and the incoming 100L family — provide
                belonging, care and peer discipleship on each campus.
              </p>
              <p className="mt-5 text-sm font-bold text-[#c2186f]">Meet the families →</p>
            </Link>
            <Link href="/fellowship/dcg" className="group rounded-2xl bg-white p-7 transition hover:-translate-y-1">
              <p className="eyebrow">Go deeper</p>
              <h2 className="mt-2 font-display text-3xl text-[#17162e]">DCG</h2>
              <p className="mt-3 text-sm leading-7 text-[#625b6d]">
                Discipleship Cell Groups are smaller settings for study, care and accountability. DCG currently
                operates at the GK campus.
              </p>
              <p className="mt-5 text-sm font-bold text-[#c2186f]">Learn about DCG →</p>
            </Link>
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="Leadership" title="Student-led, supported, accountable.">
        <div className="grid gap-8 lg:grid-cols-2">
          <div>
            <p className="text-base leading-8 text-[#4a4558]">
              Each campus has a Main House Executive Council made up of the President, Vice-President, General
              Secretary, Assistant General Secretary, Financial Secretary, Treasurer, Sisters and Welfare Cord,
              Brothers Cord, FYB Cord and all Unit Heads. The council is campus-based.
            </p>
          </div>
          <div>
            <p className="text-base leading-8 text-[#4a4558]">
              Executive designations identify responsibility; they do not automatically grant administrative access.
              Administrative permissions are scoped separately to the campus, unit or family a leader is authorised to
              serve. Family Heads provide family-level care, and Unit Heads lead their own unit&apos;s work.
            </p>
          </div>
        </div>
        <div className="mt-8 flex flex-wrap gap-4 text-sm font-semibold">
          <Link href="/campuses" className="public-link">Campus pages →</Link>
          <Link href="/about" className="public-link">About NIFES →</Link>
        </div>
      </Section>
    </>
  );
}
