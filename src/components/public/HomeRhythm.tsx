import Link from "next/link";
import { Container } from "./Container";
import { WeeklySchedule } from "./WeeklySchedule";

export function HomeRhythm() {
  return (
    <section className="bg-[#ece4d6] py-16 sm:py-24 lg:py-28">
      <Container className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
        <div>
          <p className="eyebrow">The weekly rhythm</p>
          <h2 className="display mt-4 max-w-[8ch] text-5xl text-[#111016] sm:text-6xl lg:text-[5.2rem]">Come as you are.</h2>
          <p className="mt-6 max-w-sm text-base leading-7 text-[#4d4852]">
            Walk in, sit with us, and bring your questions. You do not need to have it all figured out.
          </p>
          <Link href="/contact" className="public-btn public-btn-dark mt-7">
            Plan a visit <span aria-hidden>↗</span>
          </Link>
        </div>

        <WeeklySchedule />
      </Container>
    </section>
  );
}
