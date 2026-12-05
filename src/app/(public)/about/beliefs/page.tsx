import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { AIM, DOCTRINE, OBJECTIVES, SITE } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Our Beliefs",
  description:
    "A summary of the doctrinal statement of the Nigeria Fellowship of Evangelical Students, with a link to the official national statement.",
  path: "/about/beliefs",
});

export default function BeliefsPage() {
  return (
    <>
      <PageHero
        eyebrow="Our beliefs"
        title="Founded on the fundamental truths of Scripture."
        intro="NIFES is founded on a doctrinal basis that unites students across denominational and ethnic lines. This page summarises the official national statement; the national statement remains the authoritative text."
      />

      <Section className="py-16 sm:py-24" eyebrow="Doctrinal statement" title="What we believe.">
        <div className="grid gap-10 lg:grid-cols-[1.2fr_0.8fr] lg:gap-16">
          <ol className="space-y-0 border-t border-[#dcd2c2]">
            {DOCTRINE.map((statement, index) => (
              <li key={statement} className="flex gap-5 border-b border-[#dcd2c2] py-5">
                <span className="pt-0.5 font-display text-xl text-[#c2186f]">{String(index + 1).padStart(2, "0")}</span>
                <p className="text-sm leading-7 text-[#4a4558] sm:text-base sm:leading-8">{statement}</p>
              </li>
            ))}
          </ol>
          <aside className="space-y-8">
            <div className="rounded-2xl bg-[#17162e] p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">Aim of NIFES</p>
              <p className="mt-3 font-display text-2xl leading-snug">{AIM}</p>
            </div>
            <div className="rounded-2xl border border-[#ded4c4] bg-[#fbf7ef] p-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c2186f]">Source</p>
              <p className="mt-3 text-sm leading-7 text-[#625b6d]">
                Read the full official statement on the national website. Do not treat this summary as a replacement
                for the national doctrinal basis.
              </p>
              <a href={SITE.national.doctrineUrl} target="_blank" rel="noreferrer noopener" className="public-link mt-4 inline-flex text-sm">
                Official doctrinal statement ↗
              </a>
            </div>
          </aside>
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="max-w-3xl">
            <p className="eyebrow">Objectives</p>
            <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">What the doctrinal basis calls us to do.</h2>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              Belief is not an end in itself. The national objectives turn conviction into practice on campus and
              beyond.
            </p>
          </div>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {OBJECTIVES.map((objective) => (
              <div key={objective} className="rounded-2xl bg-white p-5">
                <p className="text-sm leading-7 text-[#4a4558]">{objective}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
