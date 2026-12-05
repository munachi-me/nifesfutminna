import { richTextToPlainText } from "@/lib/content/rich-text";
import Link from "next/link";
import { Container } from "@/components/public/Container";
import { EmptyState } from "@/components/public/EmptyState";
import { PageHero } from "@/components/public/PageHero";
import { CARDINAL_PROGRAMS } from "@/content/site";
import { PHOTOS } from "@/content/media";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export const metadata = pageMetadata({
  title: "Programs",
  description: "NIFES FUTMinna Cardinal Programs and upcoming public fellowship events across Gidan Kwano and Bosso.",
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
  const photo = PHOTOS.find((item) => item.key === "gk")!;

  return (
    <>
      <PageHero
        eyebrow="Programs"
        title="Formation for the whole of life."
        intro="Discipleship, leadership, mission and campus witness, shaped for students at GK and Bosso."
        imageSrc={photo.src}
        imageAlt={photo.alt}
        imagePosition="center 30%"
      />

      <section className={programs.length === 0 ? "py-12 sm:py-16" : "py-16 sm:py-24"}>
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Upcoming</p>
              <h2 className="display-tight mt-4 text-4xl text-[#111016] sm:text-5xl">Public fellowship events.</h2>
            </div>
            <Link href="/announcements" className="text-sm font-bold text-[#c2186f] hover:text-[#111016]">Announcements →</Link>
          </div>

          {programs.length === 0 ? (
            <EmptyState
              title="No upcoming programs at the moment."
              message="New gatherings will be shared here as they are scheduled."
              action={<Link href="/login" className="public-link inline-flex text-sm">Member login →</Link>}
            />
          ) : (
            <div className="mt-8 border-t border-[#111016]/15">
              {programs.map((program) => (
                <article key={program.id} className="grid gap-3 border-b border-[#111016]/15 py-5 sm:grid-cols-[11rem_1fr] sm:gap-8">
                  <div>
                    <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#c2186f]">{formatDateTime(program.startsAt)}</p>
                    <p className="mt-1 text-xs text-[#6c6570]">{program.venue ?? "Venue to be announced"}</p>
                  </div>
                  <div>
                    <h3 className="font-display text-2xl font-extrabold tracking-[-0.03em] text-[#111016]">{program.title}</h3>
                    {program.description ? <p className="mt-2 max-w-3xl text-sm leading-6 text-[#5c5661]">{richTextToPlainText(program.description, 500)}</p> : null}
                    <p className="mt-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#6c6570]">
                      {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES"} · {program.scope.toLowerCase()}
                    </p>
                  </div>
                </article>
              ))}
            </div>
          )}
        </Container>
      </section>

      <section className="border-y border-[#111016]/15 bg-[#ece4d6] py-16 sm:py-24">
        <Container>
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="eyebrow">Cardinal Programs</p>
              <h2 className="display-tight mt-4 text-4xl text-[#111016] sm:text-5xl">The chapter&apos;s reference list.</h2>
            </div>
            <p className="max-w-sm text-sm leading-6 text-[#5c5661]">
              These are reference names, not a restrictive dropdown. Event creators can enter their own titles.
            </p>
          </div>

          <div className="mt-10 grid gap-x-10 sm:grid-cols-2">
            {CARDINAL_PROGRAMS.map((program, index) => (
              <details key={program.title} className="group border-t border-[#111016]/20 py-4">
                <summary className="flex cursor-pointer list-none items-baseline gap-4 [&::-webkit-details-marker]:hidden">
                  <span className="text-[10px] font-extrabold tracking-[0.18em] text-[#c2186f]">{String(index + 1).padStart(2, "0")}</span>
                  <span className="font-display text-lg font-extrabold tracking-[-0.03em] text-[#111016]">{program.title}</span>
                  <span className="ml-auto text-[#c2186f] transition group-open:rotate-45" aria-hidden>+</span>
                </summary>
                <p className="mt-3 pl-8 text-sm leading-6 text-[#5c5661]">{richTextToPlainText(program.body, 600)}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>

      <section className="py-16 sm:py-20">
        <Container className="flex flex-col gap-5 rounded-[1.5rem] bg-[#111016] p-7 text-white sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div>
            <p className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#ff9bce]">Stay current</p>
            <h2 className="display-tight mt-2 text-3xl sm:text-4xl">Announcements and the member calendar.</h2>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/announcements" className="public-btn public-btn-light">Public announcements</Link>
            <Link href="/login" className="public-btn public-btn-ghost">Member login</Link>
          </div>
        </Container>
      </section>
    </>
  );
}
