import Link from "next/link";
import { Container } from "./Container";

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
    year: "numeric",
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
  return (
    <section className="py-16 sm:py-24">
      <Container>
        <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Latest updates</p>
                <h2 className="mt-3 font-display text-3xl text-[#17162e]">Announcements</h2>
              </div>
              <Link href="/announcements" className="text-sm font-semibold text-[#c2186f]">All →</Link>
            </div>
            <div className="mt-6 space-y-4">
              {announcements.length === 0 ? (
                <div className="border-t border-[#dcd2c2] py-6">
                  <p className="text-sm text-[#8a8175]">No public announcements right now.</p>
                  <Link href="/login" className="public-link mt-2 inline-flex text-sm">Member announcements →</Link>
                </div>
              ) : announcements.map((announcement) => (
                <article key={announcement.id} className="border-t border-[#dcd2c2] pt-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#8a8175]">
                    {announcement.isPinned ? <span className="text-[#c2186f]">Pinned</span> : null}
                    <span>{announcement.campus?.name ?? "NIFES FUTMinna"}</span>
                    <span aria-hidden>·</span>
                    <time dateTime={announcement.createdAt.toISOString()}>{formatDate(announcement.createdAt)}</time>
                  </div>
                  <h3 className="mt-2 font-display text-xl text-[#17162e]">{announcement.title}</h3>
                  <p className="mt-1 line-clamp-3 text-sm leading-6 text-[#625b6d]">{announcement.body}</p>
                </article>
              ))}
            </div>
          </div>
          <div>
            <div className="flex items-end justify-between gap-3">
              <div>
                <p className="eyebrow">Gather with us</p>
                <h2 className="mt-3 font-display text-3xl text-[#17162e]">Upcoming programs</h2>
              </div>
              <Link href="/programs" className="text-sm font-semibold text-[#c2186f]">All →</Link>
            </div>
            <div className="mt-6 space-y-4">
              {programs.length === 0 ? (
                <div className="border-t border-[#dcd2c2] py-6">
                  <p className="text-sm text-[#8a8175]">No public programs are currently published.</p>
                  <Link href="/login" className="public-link mt-2 inline-flex text-sm">Member calendar →</Link>
                </div>
              ) : programs.map((program) => (
                <article key={program.id} className="border-t border-[#dcd2c2] pt-4">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-[#8a8175]">
                    <span className="text-[#c2186f]">{program.unit?.name ?? program.family?.identity.name ?? program.campus?.name ?? "NIFES"}</span>
                    <span aria-hidden>·</span>
                    <time dateTime={program.startsAt.toISOString()}>{formatDateTime(program.startsAt)}</time>
                  </div>
                  <h3 className="mt-2 font-display text-xl text-[#17162e]">{program.title}</h3>
                  <p className="mt-1 text-sm text-[#625b6d]">{program.venue ?? "Venue to be announced"}</p>
                </article>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
