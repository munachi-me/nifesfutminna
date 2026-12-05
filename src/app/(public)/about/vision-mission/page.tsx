import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { MISSION, SITE, STRATEGIES, VISION } from "@/content/site";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Vision and Mission",
  description:
    "The national NIFES vision and mission, and how they shape the campus fellowship at FUTMinna.",
  path: "/about/vision-mission",
});

export default function VisionMissionPage() {
  return (
    <>
      <PageHero
        eyebrow="Vision and mission"
        title="A movement of Christ-like students, transforming campus and society."
        intro="The vision and mission below belong to the national Nigeria Fellowship of Evangelical Students. The FUTMinna chapter exists to live them out in a particular campus context."
      />

      <Section className="py-16 sm:py-24" eyebrow="National NIFES" title="The destination and the work.">
        <div className="grid gap-8 lg:grid-cols-2">
          <article className="rounded-3xl bg-[#17162e] p-8 text-white sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#ff8fc4]">Our vision</p>
            <blockquote className="mt-5 font-display text-3xl leading-[1.14] tracking-[-0.02em] sm:text-4xl">
              “{VISION}”
            </blockquote>
            <p className="mt-6 text-sm leading-7 text-indigo-100/75">
              The vision is not merely numerical growth. It is a movement of students who increasingly resemble
              Jesus Christ in character and conduct, and who carry that transformation into every sphere of life.
            </p>
          </article>
          <article className="rounded-3xl border border-[#ded4c4] bg-[#fbf7ef] p-8 sm:p-10">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#c2186f]">Our mission</p>
            <p className="mt-5 font-display text-2xl leading-[1.25] text-[#17162e] sm:text-3xl">{MISSION}</p>
            <p className="mt-6 text-sm leading-7 text-[#625b6d]">
              Evangelism and discipleship training are the immediate work. Mobilisation for post-campus impact is the
              long horizon. The campus is where students are reached, formed and sent.
            </p>
          </article>
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="max-w-3xl">
            <p className="eyebrow">Cardinal strategies</p>
            <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">Four commitments that carry the mission.</h2>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              These four national strategies are not the same as the chapter&apos;s local Cardinal Programs. The
              strategies describe the movement&apos;s core approach; the Cardinal Programs are local training and
              event expressions.
            </p>
          </div>
          <div className="mt-10 grid gap-0 border-y border-[#dcd2c2] sm:grid-cols-2 lg:grid-cols-4">
            {STRATEGIES.map((strategy, index) => (
              <div key={strategy.title} className="border-b border-[#dcd2c2] px-0 py-7 sm:px-6 sm:odd:border-r lg:border-r lg:last:border-r-0">
                <span className="text-xs font-bold tracking-[0.2em] text-[#c2186f]">0{index + 1}</span>
                <h3 className="mt-3 font-display text-2xl text-[#17162e]">{strategy.title}</h3>
                <p className="mt-2 text-sm leading-7 text-[#625b6d]">{strategy.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="At FUTMinna" title="What this looks like on our campuses.">
        <div className="grid gap-8 md:grid-cols-2">
          <div>
            <h3 className="font-display text-2xl text-[#17162e]">Students are the mission field</h3>
            <p className="mt-3 text-sm leading-7 text-[#625b6d]">
              Our first responsibility is the student in front of us: the coursemate who has never heard the gospel,
              the believer who is drifting, the new Christian who needs follow-up and the leader who needs formation.
            </p>
          </div>
          <div>
            <h3 className="font-display text-2xl text-[#17162e]">Students are also the workforce</h3>
            <p className="mt-3 text-sm leading-7 text-[#625b6d]">
              We believe students can reach students. Under the guidance of staff and associates, students lead Bible
              studies, evangelise, disciple younger believers, serve in units and organise fellowship life.
            </p>
          </div>
          <div>
            <h3 className="font-display text-2xl text-[#17162e]">The campus is a formation ground</h3>
            <p className="mt-3 text-sm leading-7 text-[#625b6d]">
              Academic work, friendships, leadership and failure are all part of discipleship. We want students to
              learn integrity, excellence, service and dependence on God while they are still on campus.
            </p>
          </div>
          <div>
            <h3 className="font-display text-2xl text-[#17162e]">Graduation is not the end</h3>
            <p className="mt-3 text-sm leading-7 text-[#625b6d]">
              The mission moves with students into workplaces, churches, families and public life. Post-campus
              training and alumni connection matter because the vision explicitly looks beyond the campus.
            </p>
          </div>
        </div>
        <div className="mt-10 flex flex-wrap gap-4 text-sm font-semibold">
          <Link href="/about/core-values" className="public-link">Read the core values →</Link>
          <a href={SITE.national.url} target="_blank" rel="noreferrer noopener" className="public-link">National NIFES ↗</a>
        </div>
      </Section>
    </>
  );
}
