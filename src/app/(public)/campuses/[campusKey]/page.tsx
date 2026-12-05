import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Container } from "@/components/public/Container";
import { PageHero } from "@/components/public/PageHero";
import { Section } from "@/components/public/Section";
import { prisma } from "@/lib/db/client";
import { pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ campusKey: string }> }): Promise<Metadata> {
  const { campusKey } = await params;
  const key = campusKey.toUpperCase();
  return pageMetadata({
    title: `${key === "GK" ? "Gidan Kwano" : "Bosso"} Campus`,
    description: `NIFES FUTMinna at the ${key === "GK" ? "Gidan Kwano (GK)" : "Bosso"} campus: fellowship life, units, families and public updates.`,
    path: `/campuses/${campusKey.toLowerCase()}`,
  });
}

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

export default async function CampusPage({ params }: { params: Promise<{ campusKey: string }> }) {
  const { campusKey } = await params;
  const campus = await prisma.campus.findUnique({
    where: { key: campusKey.toUpperCase() },
    include: {
      units: { where: { isActive: true }, orderBy: { name: "asc" } },
      campusFamilies: { where: { isActive: true }, include: { identity: true }, orderBy: { identity: { level: "asc" } } },
      leadershipPositions: {
        where: { isActive: true },
        include: { assignments: { where: { effectiveUntil: null }, include: { user: { select: { name: true } } } } },
        orderBy: { sortOrder: "asc" },
      },
    },
  });
  if (!campus) notFound();

  const now = new Date();
  const [programs, announcements] = await Promise.all([
    prisma.program.findMany({
      where: { campusId: campus.id, visibility: "PUBLIC", status: { in: ["SCHEDULED", "ONGOING"] }, startsAt: { gte: now } },
      orderBy: { startsAt: "asc" },
      take: 10,
    }),
    prisma.announcement.findMany({
      where: {
        campusId: campus.id,
        audience: { in: ["PUBLIC", "CAMPUS"] },
        status: "PUBLISHED",
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 10,
    }),
  ]);

  const isGk = campus.key === "GK";

  return (
    <>
      <PageHero
        eyebrow={`${campus.key} campus`}
        title={campus.name}
        intro={
          isGk
            ? "The Gidan Kwano campus community gathers for worship, prayer, Bible study, discipleship and service. DCG currently operates at GK."
            : "The Bosso campus community is a full expression of NIFES FUTMinna, with its own leadership, units, families and fellowship life."
        }
      />

      <Section className="py-16 sm:py-24" eyebrow="Campus life" title={`Serving students at ${campus.name}.`}>
        <div className="grid gap-8 lg:grid-cols-[1.1fr_0.9fr] lg:gap-16">
          <div className="space-y-5 text-base leading-8 text-[#4a4558]">
            <p>
              NIFES FUTMinna is one fellowship with two campus communities. Each campus has a Main House Executive
              Council, campus-specific units and campus-specific families. Public programmes and announcements can be
              shared across both campuses, while restricted member records remain scoped to the campus that owns them.
            </p>
            <p>
              If you are a student on this campus, you can create a member account, join the fellowship and then apply
              to a unit or your cohort family. General membership activates immediately.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link href="/register" className="rounded-full bg-[#17162e] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#c2186f]">Join the fellowship</Link>
              <Link href="/fellowship" className="rounded-full border border-[#c9bda9] px-6 py-3 text-sm font-bold text-[#17162e]">Fellowship life</Link>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            <div className="rounded-2xl border border-[#ded4c4] bg-white/70 p-5">
              <p className="text-3xl font-bold text-[#17162e]">{campus.units.length}</p>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a8175]">Active units</p>
            </div>
            <div className="rounded-2xl border border-[#ded4c4] bg-white/70 p-5">
              <p className="text-3xl font-bold text-[#17162e]">{campus.campusFamilies.length}</p>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a8175]">Campus families</p>
            </div>
            <div className="rounded-2xl border border-[#ded4c4] bg-white/70 p-5">
              <p className="text-3xl font-bold text-[#17162e]">{isGk ? "GK" : "Bosso"}</p>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#8a8175]">DCG {isGk ? "active" : "not listed"}</p>
            </div>
          </div>
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="eyebrow">Units</p>
              <h2 className="mt-2 font-display text-3xl text-[#17162e]">Serving teams on this campus.</h2>
              <ul className="mt-5 border-t border-[#dcd2c2]">
                {campus.units.map((unit) => (
                  <li key={unit.id} className="flex items-baseline justify-between gap-4 border-b border-[#dcd2c2] py-3">
                    <span className="font-semibold text-[#17162e]">{unit.name}{unit.alias ? ` · ${unit.alias}` : ""}</span>
                    <span className="text-right text-xs font-bold uppercase tracking-[0.14em] text-[#8a8175]">{unit.headDesignation}</span>
                  </li>
                ))}
              </ul>
              <Link href="/fellowship/units" className="public-link mt-5 inline-flex text-sm">Learn about the units →</Link>
            </div>
            <div>
              <p className="eyebrow">Families</p>
              <h2 className="mt-2 font-display text-3xl text-[#17162e]">Cohort families on this campus.</h2>
              <ul className="mt-5 border-t border-[#dcd2c2]">
                {campus.campusFamilies.map((family) => (
                  <li key={family.id} className="flex items-baseline justify-between gap-4 border-b border-[#dcd2c2] py-3">
                    <span className="font-semibold text-[#17162e]">{family.identity.name}</span>
                    <span className="text-xs font-bold uppercase tracking-[0.14em] text-[#8a8175]">
                      {family.identity.level}L{family.identity.level === "500" ? " · FYB Cord" : ""}
                    </span>
                  </li>
                ))}
              </ul>
              <Link href="/fellowship/families" className="public-link mt-5 inline-flex text-sm">Learn about families →</Link>
            </div>
          </div>
        </Container>
      </section>

      <Section className="py-16 sm:py-24" eyebrow="Leadership" title="Main House Executive Council.">
        <p className="max-w-3xl text-sm leading-7 text-[#625b6d]">
          Leadership names are published here for identification only. Contact details and private member information
          are not public. Where a position is vacant or not yet assigned, it is shown as vacant.
        </p>
        <div className="mt-8 grid gap-0 border-t border-[#dcd2c2] sm:grid-cols-2">
          {campus.leadershipPositions.map((position) => (
            <div key={position.id} className="border-b border-[#dcd2c2] py-4 sm:pr-6">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#c2186f]">{position.title}</p>
              <p className="mt-1 text-sm font-semibold text-[#17162e]">
                {position.assignments.map((assignment) => assignment.user.name).join(", ") || "Vacant"}
              </p>
            </div>
          ))}
        </div>
      </Section>

      <section className="border-y border-[#e0d6c6] bg-[#fbf7ef] py-16 sm:py-24">
        <Container>
          <div className="grid gap-10 lg:grid-cols-2 lg:gap-16">
            <div>
              <p className="eyebrow">Upcoming</p>
              <h2 className="mt-2 font-display text-3xl text-[#17162e]">Public programs.</h2>
              {programs.length === 0 ? (
                <p className="mt-4 text-sm text-[#8a8175]">No public programs are currently published for this campus.</p>
              ) : (
                <ul className="mt-5 border-t border-[#dcd2c2]">
                  {programs.map((program) => (
                    <li key={program.id} className="border-b border-[#dcd2c2] py-4">
                      <p className="font-display text-xl text-[#17162e]">{program.title}</p>
                      <p className="mt-1 text-xs font-semibold uppercase tracking-[0.12em] text-[#8a8175]">
                        {formatDateTime(program.startsAt)} · {program.venue ?? "Venue TBA"}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="eyebrow">Announcements</p>
              <h2 className="mt-2 font-display text-3xl text-[#17162e]">Campus updates.</h2>
              {announcements.length === 0 ? (
                <p className="mt-4 text-sm text-[#8a8175]">No public campus announcements right now.</p>
              ) : (
                <ul className="mt-5 border-t border-[#dcd2c2]">
                  {announcements.map((announcement) => (
                    <li key={announcement.id} className="border-b border-[#dcd2c2] py-4">
                      <p className="font-display text-xl text-[#17162e]">{announcement.title}</p>
                      <p className="mt-1 line-clamp-3 text-sm leading-6 text-[#625b6d]">{announcement.body}</p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </Container>
      </section>
    </>
  );
}
