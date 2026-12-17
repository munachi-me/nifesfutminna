import Link from "next/link";
import { Container } from "./Container";
import { VISION } from "@/content/site";
import { PublicReveal } from "./PublicReveal";

const PILLARS = [
  ["Word", "Scripture shapes the way we think, pray and live."],
  ["Community", "Forum families and small groups make faith personal."],
  ["Mission", "Students sent into their fields, churches and cities."],
] as const;

export function HomeIntro() {
  return (
    <section className="py-12 sm:py-16 lg:py-20">
      <Container className="grid gap-8 lg:grid-cols-[0.62fr_1.38fr] lg:gap-16">
        <PublicReveal>
          <p className="eyebrow">Who we are</p>
          <p className="mt-4 text-sm leading-6 text-[#6c6570]">A chapter of the Nigeria Fellowship of Evangelical Students.</p>
        </PublicReveal>
        <PublicReveal delay={80}>
          <h2 className="display-tight max-w-3xl text-3xl text-[#111016] sm:text-4xl lg:text-[3.5rem]">
            A fellowship for the whole student.
          </h2>
          <p className="mt-5 max-w-2xl text-base leading-7 text-[#4d4852]">
            We are a student-led community at FUT Minna learning to follow Jesus in worship, friendship, study and
            service. Come as you are; grow as you go.
          </p>
          <div className="mt-6 border-l-2 border-[#c2186f] pl-5">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#c2186f]">Our vision</p>
            <p className="mt-2 max-w-2xl font-display text-lg font-extrabold leading-7 tracking-[-0.03em] text-[#111016]">
              {VISION}
            </p>
          </div>
          <div className="mt-8 grid gap-5 border-t border-[#111016]/15 pt-5 sm:grid-cols-3">
            {PILLARS.map(([title, body], index) => (
              <PublicReveal key={title} delay={120 + index * 90}>
                <span className="text-[10px] font-extrabold tracking-[0.2em] text-[#c2186f]">0{index + 1}</span>
                <h3 className="mt-1.5 font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016]">{title}</h3>
                <p className="mt-1.5 text-xs leading-5 text-[#5c5661]">{body}</p>
              </PublicReveal>
            ))}
          </div>
          <Link href="/about" className="public-link mt-6 inline-flex text-sm">
            Read our vision, mission and values →
          </Link>
        </PublicReveal>
      </Container>
    </section>
  );
}
