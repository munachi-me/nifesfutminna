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
          <div className={`max-w-4xl ${align === "center" ? "mx-auto text-center" : ""}`}>
            {eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}
            {title ? (
              <h2 className="display-tight mt-4 text-4xl text-[#111016] sm:text-5xl lg:text-[3.6rem]">{title}</h2>
            ) : null}
            {intro ? <p className="mt-5 max-w-2xl text-base leading-7 text-[#4d4852] sm:text-lg">{intro}</p> : null}
          </div>
        ) : null}
        <div className={eyebrow || title || intro ? "mt-10 sm:mt-14" : ""}>{children}</div>
      </Container>
    </section>
  );
}

export function Prose({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <div className={`space-y-5 text-base leading-8 text-[#4d4852] ${className}`}>{children}</div>;
}
