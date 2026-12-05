import type { ReactNode } from "react";
import { Container } from "./Container";

export function Section({
  eyebrow,
  title,
  intro,
  children,
  className = "",
  align = "left",
}: {
  eyebrow?: string;
  title?: string;
  intro?: string;
  children: ReactNode;
  className?: string;
  align?: "left" | "center";
}) {
  return (
    <section className={className}>
      <Container>
      {eyebrow || title || intro ? (
        <div className={`max-w-3xl ${align === "center" ? "mx-auto text-center" : ""}`}>
          {eyebrow ? (
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#c2186f]">{eyebrow}</p>
          ) : null}
          {title ? (
            <h2 className="mt-3 font-display text-3xl leading-[1.08] tracking-[-0.02em] text-[#17162e] sm:text-4xl lg:text-[2.9rem]">
              {title}
            </h2>
          ) : null}
          {intro ? <p className="mt-4 text-base leading-8 text-[#5a5568] sm:text-lg">{intro}</p> : null}
        </div>
      ) : null}
      <div className={eyebrow || title || intro ? "mt-10" : ""}>{children}</div>
      </Container>
    </section>
  );
}

export function Prose({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`space-y-5 text-base leading-8 text-[#4a4558] ${className}`}>{children}</div>;
}
