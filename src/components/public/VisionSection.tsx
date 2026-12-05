import Link from "next/link";
import { Container } from "./Container";
import { Section } from "./Section";
import { MISSION, STRATEGIES, VISION } from "@/content/site";

export function VisionSection() {
  return (
    <Section className="py-16 sm:py-24" eyebrow="Our direction" title="Rooted in the national vision, lived on two campuses.">
      <div className="grid gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
        <div className="border-l-2 border-[#c2186f] pl-6 sm:pl-8">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8a8175]">National vision</p>
          <blockquote className="mt-4 font-display text-3xl leading-[1.15] tracking-[-0.02em] text-[#17162e] sm:text-4xl">
            “{VISION}”
          </blockquote>
          <p className="mt-5 text-sm leading-7 text-[#625b6d]">
            The vision is bigger than a weekly meeting. It is about students becoming like Christ now, and carrying
            that transformation into families, churches, workplaces and public life after graduation.
          </p>
        </div>
        <div className="space-y-8">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#8a8175]">National mission</p>
            <p className="mt-3 text-lg leading-8 text-[#3e384c]">{MISSION}</p>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            {STRATEGIES.map((strategy, index) => (
              <div key={strategy.title} className="rounded-2xl border border-[#ded4c4] bg-white/70 p-5">
                <span className="text-[11px] font-bold tracking-[0.18em] text-[#c2186f]">0{index + 1}</span>
                <h3 className="mt-2 font-display text-xl text-[#17162e]">{strategy.title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#625b6d]">{strategy.body}</p>
              </div>
            ))}
          </div>
          <Link href="/about/vision-mission" className="public-link text-sm">
            Read the vision and mission in full →
          </Link>
        </div>
      </div>
    </Section>
  );
}

export function ValuesSection() {
  return (
    <section className="bg-[#17162e] py-16 text-white sm:py-24">
      <Container>
        <div className="grid gap-10 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#ff8fc4]">What we hold</p>
            <h2 className="mt-3 font-display text-3xl leading-[1.08] tracking-[-0.02em] sm:text-5xl">
              Ten values that shape the way we disciple students.
            </h2>
            <p className="mt-5 max-w-md text-base leading-8 text-indigo-100/75">
              These are national NIFES values, not a local slogan. They describe the convictions that should be
              visible in our teaching, leadership, relationships and witness.
            </p>
            <Link href="/about/core-values" className="mt-7 inline-flex rounded-full border border-white/25 px-5 py-2.5 text-sm font-bold transition hover:bg-white/10">
              Explore all core values
            </Link>
          </div>
          <div className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
            {CORE_VALUES_SLICE.map((value, index) => (
              <div key={value.title} className="border-t border-white/15 pt-4">
                <span className="text-[11px] font-bold tracking-[0.2em] text-[#ff8fc4]">{String(index + 1).padStart(2, "0")}</span>
                <h3 className="mt-2 font-display text-xl text-white">{value.title}</h3>
                <p className="mt-2 text-sm leading-6 text-indigo-100/70">{value.body}</p>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

import { CORE_VALUES } from "@/content/site";
const CORE_VALUES_SLICE = CORE_VALUES.slice(0, 6);
