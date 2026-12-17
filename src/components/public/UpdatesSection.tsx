import { richTextToPlainText } from "@/lib/content/rich-text";
import Link from "next/link";
import { Container } from "./Container";
import { PublicReveal } from "./PublicReveal";

type AnnouncementSummary = {
  id: string;
  title: string;
  body: string;
  isPinned: boolean;
  createdAt: Date;
  campus: { name: string } | null;
};

type ProgramSummary = {
  id: string;
  title: string;
  venue: string | null;
  startsAt: Date;
  campus: { name: string } | null;
  unit: { name: string } | null;
  family: { identity: { name: string } } | null;
};

function formatDate(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    timeZone: "Africa/Lagos",
  }).format(date);
}

function formatDateTime(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(date);
}

export function UpdatesSection({
  announcements,
  programs,
}: {
  announcements: AnnouncementSummary[];
  programs: ProgramSummary[];
}) {
  if (announcements.length === 0 && programs.length === 0) return null;

  return (
    <section className="py-12 sm:py-16">
      <Container>
        <PublicReveal>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">What&apos;s happening</p>
              <h2 className="display-tight mt-3 text-3xl text-[#111016] sm:text-4xl">Latest from the fellowship.</h2>
            </div>
            <div className="flex gap-5 text-sm font-bold">
              <Link href="/announcements" className="text-[#c2186f] hover:text-[#111016]">Announcements →</Link>
              <Link href="/programs" className="text-[#c2186f] hover:text-[#111016]">Programs →</Link>
            </div>
          </div>
        </PublicReveal>

        <div className="mt-8 grid gap-8 lg:grid-cols-2 lg:gap-12">
          {announcements.length > 0 ? (
            <PublicReveal delay={70}>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#6c6570]">Announcements</p>
              <div className="mt-4 border-t border-[#111016]/15">
                {announcements.slice(0, 3).map((announcement) => (
                  <article key={announcement.id} className="group border-b border-[#111016]/15 py-4 transition hover:border-[#c2186f]/35">
                    <div className="flex flex-wrap items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#6c6570]">
                      {announcement.isPinned ? <span className="text-[#c2186f]">Pinned</span> : null}
                      <span>{announcement.campus?.name ?? "NIFES FUTMinna"}</span>
                      <span aria-hidden>·</span>
                      <time dateTime={announcement.createdAt.toISOString()}>{formatDate(announcement.createdAt)}</time>
                    </div>
                    <h3 className="mt-1.5 font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016] transition group-hover:text-[#c2186f]">{announcement.title}</h3>
                    <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[#5c5661]">{richTextToPlainText(announcement.body, 200)}</p>
                  </article>
                ))}
              </div>
            </PublicReveal>
          ) : null}

          {programs.length > 0 ? (
            <PublicReveal delay={130}>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#6c6570]">Upcoming</p>
              <div className="mt-4 border-t border-[#111016]/15">
                {programs.slice(0, 3).map((program) => (
                  <article key={program.id} className="group grid gap-1.5 border-b border-[#111016]/15 py-4 transition hover:border-[#c2186f]/35 sm:grid-cols-[5.5rem_1fr] sm:gap-4">
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#c2186f]">{formatDateTime(program.startsAt)}</p>
                    <div>
                      <h3 className="font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016] transition group-hover:text-[#c2186f]">{program.title}</h3>
                      <p className="mt-0.5 text-xs text-[#5c5661]">{program.venue ?? "Venue to be announced"}</p>
                    </div>
                  </article>
                ))}
              </div>
            </PublicReveal>
          ) : null}
        </div>
      </Container>
    </section>
  );
}
