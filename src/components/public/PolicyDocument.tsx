import Link from "next/link";
import type { ReactNode } from "react";
import { Container } from "./Container";

export interface PolicySection {
  id: string;
  title: string;
  summary?: string;
  content: ReactNode;
}

function PolicyContents({ sections, label }: { sections: PolicySection[]; label: string }) {
  return (
    <nav aria-label={label}>
      <ol className="grid gap-2.5 text-sm">
        {sections.map((section, index) => (
          <li key={section.id}>
            <Link
              href={`#${section.id}`}
              className="group flex items-start gap-3 rounded-md text-[#4d4852] transition hover:text-[#c2186f] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#c2186f]"
            >
              <span className="mt-0.5 text-[10px] font-extrabold tracking-[0.14em] text-[#b01360]">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="font-semibold leading-5 group-hover:underline group-hover:underline-offset-4">{section.title}</span>
            </Link>
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function PolicyDocument({
  eyebrow,
  title,
  intro,
  sections,
}: {
  eyebrow: string;
  title: string;
  intro: string;
  sections: PolicySection[];
}) {
  return (
    <>
      <section className="border-b border-[#111016]/15 bg-[#ece4d6]">
        <Container className="py-12 sm:py-16 lg:py-20">
          <div className="max-w-4xl">
            <p className="eyebrow">{eyebrow}</p>
            <h1 className="display mt-3 text-[2.6rem] text-[#111016] sm:text-6xl lg:text-[4.3rem]">{title}</h1>
            <p className="mt-5 max-w-2xl text-sm leading-7 text-[#4d4852] sm:text-base sm:leading-8">{intro}</p>
          </div>
        </Container>
      </section>

      <section className="py-10 sm:py-16">
        <Container className="grid gap-8 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-16">
          <aside className="min-w-0">
            <details className="rounded-xl border border-[#111016]/12 bg-[#fbf7ef] p-4 lg:hidden">
              <summary className="cursor-pointer text-xs font-extrabold uppercase tracking-[0.16em] text-[#111016]">
                On this page
              </summary>
              <div className="mt-4">
                <PolicyContents sections={sections} label={`${eyebrow} contents`} />
              </div>
            </details>

            <div className="hidden lg:sticky lg:top-28 lg:block">
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#b01360]">On this page</p>
              <div className="mt-4 border-t border-[#111016]/15 pt-4">
                <PolicyContents sections={sections} label={`${eyebrow} contents`} />
              </div>
            </div>
          </aside>

          <div className="min-w-0 max-w-3xl">
            {sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                className="scroll-mt-28 border-t border-[#111016]/15 py-8 first:border-t-0 first:pt-0 sm:py-10 sm:first:pt-0"
              >
                <div className="flex items-baseline gap-3">
                  <span className="shrink-0 text-[10px] font-extrabold tracking-[0.16em] text-[#b01360]">
                    {String(index + 1).padStart(2, "0")}
                  </span>
                  <h2 className="font-display text-2xl font-extrabold tracking-[-0.04em] text-[#111016] sm:text-3xl">
                    {section.title}
                  </h2>
                </div>
                {section.summary ? (
                  <p className="mt-3 border-l-2 border-[#c2186f]/45 pl-4 text-sm font-semibold leading-6 text-[#3d3942]">
                    {section.summary}
                  </p>
                ) : null}
                <div className="mt-4 space-y-4 text-[15px] leading-7 text-[#4d4852]">{section.content}</div>
              </section>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}
