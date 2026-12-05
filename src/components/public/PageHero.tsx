import type { ReactNode } from "react";
import { Container } from "./Container";
import { CrossPattern } from "./CrossPattern";

export function PageHero({
  eyebrow,
  title,
  intro,
  meta,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  meta?: ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-[#17162e] text-white">
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_78%_15%,rgba(233,30,140,0.22),transparent_28rem),radial-gradient(circle_at_12%_100%,rgba(59,59,152,0.5),transparent_34rem)]" />
      <CrossPattern className="absolute -right-10 top-0 h-72 w-72 text-white/[0.08]" />
      <Container className="relative py-14 sm:py-20">
        <p className="text-xs font-bold uppercase tracking-[0.22em] text-[#ff8fc4]">{eyebrow}</p>
        <h1 className="mt-4 max-w-4xl font-display text-4xl leading-[1.02] tracking-[-0.03em] sm:text-5xl lg:text-6xl">
          {title}
        </h1>
        <p className="mt-6 max-w-3xl text-base leading-8 text-indigo-100/85 sm:text-lg">{intro}</p>
        {meta ? <div className="mt-8">{meta}</div> : null}
      </Container>
    </section>
  );
}
