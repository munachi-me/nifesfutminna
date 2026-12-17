import Link from "next/link";
import { Container } from "./Container";
import { WeeklySchedule } from "./WeeklySchedule";
import { PublicReveal } from "./PublicReveal";

export function HomeRhythm() {
  return (
    <section className="bg-[#ece4d6] py-12 sm:py-16 lg:py-20">
      <Container className="grid gap-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
        <PublicReveal>
          <p className="eyebrow">The weekly rhythm</p>
          <h2 className="display mt-3 max-w-[8ch] text-4xl text-[#111016] sm:text-5xl lg:text-[4.2rem]">Come as you are.</h2>
          <p className="mt-4 max-w-sm text-sm leading-6 text-[#4d4852]">
            Walk in, sit with us, and bring your questions. You do not need to have it all figured out.
          </p>
          <Link href="/contact" className="public-btn public-btn-dark mt-5">
            Plan a visit <span aria-hidden>↗</span>
          </Link>
        </PublicReveal>

        <PublicReveal delay={90}>
          <WeeklySchedule />
        </PublicReveal>
      </Container>
    </section>
  );
}
