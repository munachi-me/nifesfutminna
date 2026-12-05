import Link from "next/link";
import { Container } from "./Container";
import { VISION } from "@/content/site";

const PILLARS = [
  ["Word", "Scripture shapes the way we think, pray and live."],
  ["Community", "Cohort families and small groups make faith personal."],
  ["Mission", "Students sent into their fields, churches and cities."],
] as const;

export function HomeIntro() {
  return (
    <section className="py-16 sm:py-24 lg:py-28">
      <Container className="grid gap-10 lg:grid-cols-[0.62fr_1.38fr] lg:gap-20">
        <div>
          <p className="eyebrow">Who we are</p>
          <p className="mt-4 text-sm leading-6 text-[#6c6570]">A chapter of the Nigeria Fellowship of Evangelical Students.</p>
        </div>
        <div>
          <h2 className="display-tight max-w-3xl text-4xl text-[#111016] sm:text-5xl lg:text-[4.3rem]">
            A fellowship for the whole student.
          </h2>
          <p className="mt-6 max-w-2xl text-lg leading-8 text-[#4d4852]">
            We are a student-led community at FUT Minna learning to follow Jesus in worship, friendship, study and
            service. Come as you are; grow as you go.
          </p>
          <div className="mt-8 border-l-2 border-[#c2186f] pl-5">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#c2186f]">Our vision</p>
            <p className="mt-2 max-w-2xl font-display text-xl font-extrabold leading-7 tracking-[-0.03em] text-[#111016]">
              {VISION}
            </p>
          </div>
          <div className="mt-10 grid gap-6 border-t border-[#111016]/15 pt-6 sm:grid-cols-3">
            {PILLARS.map(([title, body], index) => (
              <div key={title}>
                <span className="text-[10px] font-extrabold tracking-[0.2em] text-[#c2186f]">0{index + 1}</span>
                <h3 className="mt-2 font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#5c5661]">{body}</p>
              </div>
            ))}
          </div>
          <Link href="/about" className="public-link mt-8 inline-flex text-sm">
            Read our vision, mission and values →
          </Link>
        </div>
      </Container>
    </section>
  );
}
