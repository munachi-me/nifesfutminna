import { richTextToPlainText } from "@/lib/content/rich-text";
import Link from "next/link";
import { Container } from "./Container";
import { CARDINAL_PROGRAMS } from "@/content/site";

export function ProgramsSection() {
  return (
    <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
      <Container>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl">
            <p className="eyebrow">Local formation</p>
            <h2 className="mt-3 font-display text-3xl leading-tight tracking-[-0.02em] text-[#17162e] sm:text-4xl">
              NIFES FUTMinna Cardinal Programs.
            </h2>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              These are the chapter&apos;s reference programmes for discipleship, leadership, mission and campus witness.
              They are not the same as the four national cardinal strategies, and they are not a restriction on the
              titles event creators may use.
            </p>
          </div>
          <Link href="/programs" className="public-link text-sm">All programs →</Link>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {CARDINAL_PROGRAMS.slice(0, 6).map((program) => (
            <article key={program.title} className="rounded-2xl bg-white p-6 shadow-[0_1px_2px_rgba(23,22,46,0.04)]">
              <h3 className="font-display text-xl text-[#17162e]">{program.title}</h3>
              <p className="mt-2 text-sm leading-6 text-[#625b6d]">{richTextToPlainText(program.body, 260)}</p>
            </article>
          ))}
        </div>
        <p className="mt-6 text-xs leading-6 text-[#8a8175]">
          Programme descriptions are general introductions. Dates, venues and current editions should be confirmed by
          the chapter before publication.
        </p>
      </Container>
    </section>
  );
}
