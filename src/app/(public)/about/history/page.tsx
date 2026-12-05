import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { NATIONAL_HISTORY, SITE } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "History",
  description:
    "The verified national story of the Nigeria Fellowship of Evangelical Students, and the local history structure for NIFES FUTMinna.",
  path: "/about/history",
});

export default function HistoryPage() {
  return (
    <>
      <PageHero
        eyebrow="History"
        title="A movement that began with students, for students."
        intro="NIFES was born from a wider evangelical student witness in Africa. The national story is well documented; the FUTMinna chapter's dated local story is still being compiled and is not invented here."
      />

      <Section className="py-16 sm:py-24" eyebrow="National story" title="From a shared vision to a Nigerian movement.">
        <div className="grid gap-0 border-t border-[#dcd2c2]">
          {NATIONAL_HISTORY.map((milestone) => (
            <article key={milestone.year} className="grid gap-4 border-b border-[#dcd2c2] py-7 sm:grid-cols-[8rem_1fr] sm:gap-8">
              <p className="font-display text-xl text-[#c2186f]">{milestone.year}</p>
              <div>
                <h3 className="font-display text-2xl text-[#17162e]">{milestone.title}</h3>
                <p className="mt-2 max-w-3xl text-sm leading-7 text-[#625b6d] sm:text-base sm:leading-8">{milestone.body}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="mt-8 text-xs leading-6 text-[#8a8175]">
          National history is based on the official NIFES history page. Read the source at{" "}
          <a href={SITE.national.historyUrl} target="_blank" rel="noreferrer noopener" className="underline decoration-[#d8a4bf] underline-offset-4 hover:text-[#c2186f]">
            updates.nifes.org.ng/our-history
          </a>.
        </p>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
            <div>
              <p className="eyebrow">Local story</p>
              <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">The FUTMinna chapter timeline is being completed.</h2>
              <p className="mt-4 text-base leading-8 text-[#625b6d]">
                This website does not publish founding dates, past leaders or local milestones that have not been
                verified. The chapter is invited to supply a documented timeline so that the story can be told with
                accuracy and gratitude.
              </p>
              <Link href="/contact" className="public-link mt-6 inline-flex text-sm">Submit a history contribution →</Link>
            </div>
            <div className="rounded-2xl border border-dashed border-[#c9bda9] bg-white/60 p-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c2186f]">Content owner review</p>
              <p className="mt-3 text-sm leading-7 text-[#625b6d]">
                Needed before publication: the chapter&apos;s founding date and founding story, verified campus
                milestones, past chapter leaders, and significant ministry transitions. Each item should include a
                source or named reviewer.
              </p>
              <ul className="mt-4 space-y-2 text-sm text-[#625b6d]">
                <li>• Founding date and founding group</li>
                <li>• Establishment at GK and Bosso</li>
                <li>• Significant programmes and buildings</li>
                <li>• Past presidents and unit heads</li>
              </ul>
            </div>
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="Today" title="A chapter within a living movement.">
        <div className="grid gap-6 md:grid-cols-3">
          <div className="border-t border-[#dcd2c2] pt-4">
            <h3 className="font-display text-xl text-[#17162e]">Rooted nationally</h3>
            <p className="mt-2 text-sm leading-7 text-[#625b6d]">The chapter shares the national vision, doctrine and values and participates in national training and conferences.</p>
          </div>
          <div className="border-t border-[#dcd2c2] pt-4">
            <h3 className="font-display text-xl text-[#17162e]">Located locally</h3>
            <p className="mt-2 text-sm leading-7 text-[#625b6d]">Fellowship life is organised at Gidan Kwano and Bosso, with campus-specific leadership, units and families.</p>
          </div>
          <div className="border-t border-[#dcd2c2] pt-4">
            <h3 className="font-display text-xl text-[#17162e]">Open to adding evidence</h3>
            <p className="mt-2 text-sm leading-7 text-[#625b6d]">The local timeline will grow as verified records, photographs and testimonies are supplied by authorised chapter historians.</p>
          </div>
        </div>
      </Section>
    </>
  );
}
