import Link from "next/link";
import { Container } from "./Container";
import { CrossPattern } from "./CrossPattern";
import { HeroArt } from "./HeroArt";
import { LOCAL_THEMES } from "@/content/site";

export function HomeHero() {
  return (
    <>
      <section className="relative overflow-hidden bg-[#17162e] text-white">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_80%_5%,rgba(233,30,140,0.24),transparent_30rem),radial-gradient(circle_at_5%_90%,rgba(59,59,152,0.55),transparent_38rem)]" />
        <CrossPattern className="absolute -left-16 bottom-0 h-80 w-80 text-white/[0.05]" />
        <Container className="relative grid items-center gap-12 py-16 sm:py-20 lg:grid-cols-[1.15fr_0.85fr] lg:py-24">
          <div className="public-rise">
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.06] px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] text-white/80">
              <span className="h-1.5 w-1.5 rounded-full bg-[#ff8fc4]" />
              NIFES FUTMinna · Gidan Kwano &amp; Bosso
            </p>
            <h1 className="mt-7 max-w-3xl font-display text-[2.9rem] leading-[0.98] tracking-[-0.04em] sm:text-6xl lg:text-7xl">
              Students reaching students <span className="text-[#ff8fc4]">for Christ.</span>
            </h1>
            <p className="mt-7 max-w-2xl text-base leading-8 text-indigo-100/85 sm:text-lg">
              We are a Christ-centred campus fellowship at the Federal University of Technology, Minna. Our work is
              simple and serious: help students meet Jesus, grow deeply in Scripture, serve faithfully and carry the
              gospel into their professions and communities.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-3">
              <Link href="/register" className="rounded-full bg-white px-6 py-3 text-sm font-bold text-[#17162e] transition hover:bg-[#ff8fc4]">
                Join the fellowship
              </Link>
              <Link href="#what-we-do" className="rounded-full border border-white/25 px-6 py-3 text-sm font-bold text-white transition hover:bg-white/10">
                Explore our activities
              </Link>
            </div>
            <p className="mt-7 text-xs font-semibold uppercase tracking-[0.18em] text-white/45">
              A campus expression of the Nigeria Fellowship of Evangelical Students
            </p>
          </div>
          <div className="public-rise public-rise-delay-1">
            <HeroArt />
          </div>
        </Container>
      </section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef]">
        <Container className="grid gap-8 py-12 md:grid-cols-[0.8fr_1.2fr] md:py-16">
          <div>
            <p className="eyebrow">Who we are</p>
            <h2 className="mt-3 font-display text-3xl leading-tight tracking-[-0.02em] text-[#17162e] sm:text-4xl">
              A fellowship with a campus address and a kingdom horizon.
            </h2>
          </div>
          <div className="grid gap-8 sm:grid-cols-3">
            {LOCAL_THEMES.map((theme) => (
              <div key={theme.label}>
                <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-[#c2186f]">{theme.label}</p>
                <h3 className="mt-2 font-display text-xl text-[#17162e]">{theme.title}</h3>
                <p className="mt-2 text-sm leading-7 text-[#625b6d]">{theme.body}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
