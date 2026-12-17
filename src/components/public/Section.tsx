import type { ReactNode } from "react";
import { Container } from "./Container";
import { PublicReveal } from "./PublicReveal";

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
          <PublicReveal>
            <div className={`max-w-4xl ${align === "center" ? "mx-auto text-center" : ""}`}>
              {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
              {title ? (
                <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl lg:text-[3.1rem]">{title}</h2>
              ) : null}
              {intro ? <p className="mt-4 max-w-2xl text-sm leading-6 text-[#4d4852] sm:text-base sm:leading-7">{intro}</p> : null}
            </div>
          </PublicReveal>
        ) : null}
        <div className={eyebrow || title || intro ? "mt-8 sm:mt-10" : ""}>{children}</div>
      </Container>
    </section>
  );
}

export function Prose({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`space-y-5 text-base leading-8 text-[#4d4852] ${className}`}>{children}</div>;
}
