import Link from "next/link";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { PHILOSOPHY, SITE } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Our Philosophy",
  description:
    "Students reaching students for Christ: the philosophy behind student initiative, staff partnership and discipleship in NIFES.",
  path: "/about/philosophy",
});

export default function PhilosophyPage() {
  return (
    <>
      <PageHero
        eyebrow="Our philosophy"
        title="Students reaching students for Christ."
        intro="NIFES is not a staff-run programme for students. It is a student-led movement in which students are both the target and the drivers of the vision, supported by staff and associates."
      />

      <Section className="py-16 sm:py-24" eyebrow="The principle" title="Student initiative is not a slogan. It is a structure of responsibility.">
        <div className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <div className="space-y-8">
            {PHILOSOPHY.map((paragraph, index) => (
              <p key={paragraph} className="text-base leading-8 text-[#4a4558] sm:text-lg sm:leading-9">
                {index === 0 ? <span className="float-left mr-3 mt-1 font-display text-6xl leading-[0.8] text-[#c2186f]">S</span> : null}
                {paragraph.slice(index === 0 ? 1 : 0)}
              </p>
            ))}
          </div>
          <div className="space-y-5">
            <div className="rounded-2xl bg-[#17162e] p-6 text-white">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">Students</p>
              <p className="mt-3 text-sm leading-7 text-indigo-100/80">
                Students pray, study Scripture, evangelise, disciple peers, lead units and organise campus fellowship.
              </p>
            </div>
            <div className="rounded-2xl border border-[#ded4c4] bg-[#fbf7ef] p-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c2186f]">Staff and associates</p>
              <p className="mt-3 text-sm leading-7 text-[#625b6d]">
                Staff and associates provide training, spiritual oversight, continuity, resources and partnership so
                that student leadership is supported rather than abandoned.
              </p>
            </div>
            <div className="rounded-2xl border border-[#ded4c4] p-6">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c2186f]">The partnership</p>
              <p className="mt-3 text-sm leading-7 text-[#625b6d]">
                Mutual respect, clear spheres of responsibility and spiritual authority allow students, staff and
                associates to serve without confusion.
              </p>
            </div>
            <a href={SITE.national.philosophyUrl} target="_blank" rel="noreferrer noopener" className="public-link inline-flex text-sm">
              Read the national philosophy ↗
            </a>
          </div>
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-20">
        <div className="mx-auto max-w-4xl px-5 text-center sm:px-6">
          <p className="font-display text-3xl leading-[1.2] text-[#17162e] sm:text-4xl">
            “In every student that steps into the campus is a potential to be great and useful to God&apos;s kingdom
            and humanity.”
          </p>
          <p className="mt-4 text-xs font-bold uppercase tracking-[0.2em] text-[#8a8175]">National NIFES</p>
          <div className="mt-7 flex flex-wrap justify-center gap-4 text-sm font-semibold">
            <Link href="/about/core-values" className="public-link">Core values →</Link>
            <Link href="/fellowship/units" className="public-link">Serve in a unit →</Link>
          </div>
        </div>
      </section>
    </>
  );
}
