import Link from "next/link";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { CARDINAL_PROGRAMS } from "@/content/site";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Programs",
  description:
    "NIFES FUTMinna Cardinal Programs and upcoming public fellowship events across Gidan Kwano and Bosso.",
  path: "/programs",
});

function formatDateTime(date: Date) {
  return new Intl.DateTimeFormat("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  }).format(date);
}

export default async function PublicPrograms() {
  const now = new Date();
  const programs = await prisma.program.findMany({
    where: { visibility: "PUBLIC", status: { in: ["SCHEDULED", "ONGOING"] }, startsAt: { gte: now } },
    include: { campus: true, unit: true, family: { include: { identity: true } }, dcgGroup: true },
    orderBy: { startsAt: "asc" },
    take: 50,
  });

  return (
    <>
      <PageHero
        eyebrow="Programs"
        title="Formation for campus life and the life after it."
        intro="The chapter's Cardinal Programs are a local reference list for discipleship, leadership, mission and campus witness. Upcoming public events appear below when they are published by authorised leaders."
      />

      <Section className="py-16 sm:py-24" eyebrow="Upcoming" title="Public fellowship events.">
        {programs.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#c9bda9] bg-white/60 p-8">
            <p className="font-display text-2xl text-[#17162e]">No public programs are currently published.</p>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-[#625b6d]">
              Members see the full campus, unit, family and DCG calendar after signing in. Public events appear here
              only when a leader explicitly publishes them to a public audience.
            </p>
            <Link href="/login" className="public-link mt-4 inline-flex text-sm">Member login →</Link>
          </div>
        ) : (
          <ul className="border-t border-[#dcd2c2]">
            {programs.map((program) => (
              <li key={program.id} className="grid gap-3 border-b border-[#dcd2c2] py-5 sm:grid-cols-[12rem_1fr] sm:gap-8">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c2186f]">{formatDateTime(program.startsAt)}</p>
                  <p className="mt-1 text-xs text-[#8a8175]">{program.venue ?? "Venue to be announced"}</p>
                </div>
                <div>
                  <h3 className="font-display text-2xl text-[#17162e]">{program.title}</h3>
                  {program.description ? <p className="mt-2 max-w-3xl text-sm leading-7 text-[#625b6d]">{program.description}</p> : null}
                  <p className="mt-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#8a8175]">
                    {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES"} · {program.scope.toLowerCase()}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="max-w-3xl">
            <p className="eyebrow">Cardinal Programs</p>
            <h2 className="mt-3 font-display text-3xl text-[#17162e] sm:text-4xl">The chapter&apos;s reference programme list.</h2>
            <p className="mt-4 text-base leading-8 text-[#625b6d]">
              These are local NIFES FUTMinna programmes, not the four national cardinal strategies. They are
              reference information for public understanding. Event creators remain free to enter their own titles;
              this list is not a restrictive enum.
            </p>
          </div>
          <div className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {CARDINAL_PROGRAMS.map((program, index) => (
              <article key={program.title} className="rounded-2xl bg-white p-6">
                <span className="text-xs font-bold tracking-[0.2em] text-[#c2186f]">{String(index + 1).padStart(2, "0")}</span>
                <h3 className="mt-2 font-display text-xl text-[#17162e]">{program.title}</h3>
                <p className="mt-2 text-sm leading-7 text-[#625b6d]">{program.body}</p>
              </article>
            ))}
          </div>
          <p className="mt-8 text-xs leading-6 text-[#8a8175]">
            Descriptions are general introductions only. Dates, venues, editions and current programme details must be
            confirmed by the chapter before publication.
          </p>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="flex flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <p className="eyebrow">Stay current</p>
            <h2 className="mt-2 font-display text-3xl text-[#17162e]">Announcements and the member calendar.</h2>
            <p className="mt-2 max-w-2xl text-sm leading-7 text-[#625b6d]">
              Public announcements are open to everyone. Members see campus, unit, family and DCG updates in their
              dashboard.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/announcements" className="rounded-full border border-[#c9bda9] px-5 py-2.5 text-sm font-bold text-[#17162e]">Public announcements</Link>
            <Link href="/login" className="rounded-full bg-[#17162e] px-5 py-2.5 text-sm font-bold text-white">Member login</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
