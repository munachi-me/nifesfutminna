import Link from "next/link";
import { CARDINAL_PROGRAMS } from "@/content/site";

export function ProgramMarquee() {
  const items = [...CARDINAL_PROGRAMS, ...CARDINAL_PROGRAMS];

  return (
    <section className="overflow-hidden border-y border-[#111016]/15 bg-[#e91e8c] py-4 text-white">
      <Link href="/programs" className="group block overflow-hidden" aria-label="Explore the Cardinal Programs">
        <div className="marquee group-hover:[animation-play-state:paused]">
          {items.map((program, index) => (
            <span key={`${program.title}-${index}`} className="flex shrink-0 items-center gap-8 pr-8 text-sm font-extrabold uppercase tracking-[0.12em]">
              {program.title}
              <span aria-hidden className="text-white/55">✦</span>
            </span>
          ))}
        </div>
      </Link>
    </section>
  );
}
