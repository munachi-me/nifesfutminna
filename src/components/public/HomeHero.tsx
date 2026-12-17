import Link from "next/link";
import { Container } from "./Container";
import { HeroCarousel } from "./HeroCarousel";
import { HERO_SLIDES } from "@/content/media";

export function HomeHero() {
  return (
    <section className="relative overflow-hidden bg-[#f3efe6]">
      <div aria-hidden className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#c2186f]/35 to-transparent" />
      <Container className="grid gap-8 pb-9 pt-7 sm:pt-10 lg:grid-cols-[1.02fr_0.98fr] lg:items-center lg:gap-12 lg:pb-12 lg:pt-12 xl:gap-16">
        <div className="flex flex-col justify-center">
          <p className="public-rise inline-flex w-fit items-center gap-2 rounded-full border border-[#111016]/20 bg-[#faf7f0]/60 px-3 py-1.5 text-[9px] font-extrabold uppercase tracking-[0.2em] text-[#3d3942] backdrop-blur">
            <span className="h-1.5 w-1.5 rounded-full bg-[#e91e8c]" />
            NIFES FUTMinna · GK + Bosso
          </p>
          <h1 className="public-rise public-rise-delay-1 display mt-5 max-w-[13ch] text-[2.9rem] text-[#111016] sm:text-6xl lg:text-[5.15rem]">
            Students reaching students <span className="text-[#c2186f]">for Christ.</span>
          </h1>
          <p className="public-rise public-rise-delay-2 mt-6 max-w-lg text-sm leading-6 text-[#4d4852] sm:text-base sm:leading-7">
            One fellowship. Two campuses. A generation learning to follow Jesus with their whole lives.
          </p>
          <div className="public-rise public-rise-delay-3 mt-6 flex flex-wrap gap-3">
            <Link href="/register" className="public-btn public-btn-dark">
              Join us <span aria-hidden>↗</span>
            </Link>
            <Link href="/fellowship" className="public-btn public-btn-outline">
              Explore our fellowship
            </Link>
          </div>
          <div className="public-rise public-rise-delay-4 mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#111016]/15 pt-4 text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#6c6570]">
            <span>Sunday · 2:30 PM</span>
            <span aria-hidden className="text-[#c2186f]">✦</span>
            <span>Tuesday &amp; Thursday · 7:00 PM</span>
          </div>
        </div>

        <div className="public-rise public-rise-delay-2">
          <HeroCarousel slides={HERO_SLIDES} />
        </div>
      </Container>

      <div className="border-t border-[#111016]/15">
        <Container className="flex items-center justify-between gap-2 py-3 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#5c5661] sm:justify-start sm:gap-x-7 sm:text-[10px] sm:tracking-[0.2em]">
          <span>Worship</span>
          <span aria-hidden className="hidden text-[#c2186f] sm:inline">✦</span>
          <span>Word</span>
          <span aria-hidden className="hidden text-[#c2186f] sm:inline">✦</span>
          <span>Community</span>
          <span aria-hidden className="hidden text-[#c2186f] sm:inline">✦</span>
          <span>Mission</span>
        </Container>
      </div>
    </section>
  );
}
