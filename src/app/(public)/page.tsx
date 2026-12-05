import Link from "next/link";
import { prisma } from "@/lib/db/client";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Home() {
  const now = new Date();
  const [announcements, programs, campuses] = await Promise.all([
    prisma.announcement.findMany({
      where: {
        audience: "PUBLIC",
        status: "PUBLISHED",
        OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
      },
      include: { campus: true },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 3,
    }),
    prisma.program.findMany({
      where: { visibility: "PUBLIC", status: { in: ["SCHEDULED", "ONGOING"] }, startsAt: { gte: now } },
      include: { campus: true, unit: true, family: { include: { identity: true } } },
      orderBy: { startsAt: "asc" },
      take: 4,
    }),
    prisma.campus.findMany({
      include: { _count: { select: { members: true, units: true, campusFamilies: true } } },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-12">
      <section className="rounded-2xl bg-[var(--nifes-blue)] px-6 py-12 text-white sm:px-10">
        <p className="text-sm uppercase tracking-widest text-white/70">Nigeria Fellowship of Evangelical Students</p>
        <h1 className="mt-2 text-3xl font-bold sm:text-5xl">NIFES FUTMinna</h1>
        <p className="mt-4 max-w-2xl text-white/85">
          One fellowship, two campuses — Gidan Kwano (GK) and Bosso. Programs, announcements, units and families
          in a single member and leadership platform.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a href="/register" className="rounded-md bg-white px-4 py-2 text-sm font-semibold text-[var(--nifes-blue)]">Create member account</a>
          <a href="/programs" className="rounded-md border border-white/40 px-4 py-2 text-sm font-semibold">See programs</a>
          <a href="/services/request" className="rounded-md border border-white/40 px-4 py-2 text-sm font-semibold">Request a service</a>
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Campuses</h2>
          <Link href="/campuses" className="text-sm text-[var(--nifes-blue)] hover:underline">All campuses</Link>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          {campuses.map((campus) => (
            <Card key={campus.id} title={campus.name}>
              <p className="text-sm text-slate-600">
                {campus._count.members} members · {campus._count.units} units · {campus._count.campusFamilies} families
              </p>
              <a className="mt-3 inline-block text-sm text-[var(--nifes-blue)] hover:underline" href={`/campuses/${campus.key.toLowerCase()}`}>
                Visit {campus.key} campus →
              </a>
            </Card>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold">Public announcements</h2>
            <a href="/announcements" className="text-sm text-[var(--nifes-blue)] hover:underline">All</a>
          </div>
          {announcements.length === 0 ? <p className="text-sm text-slate-500">No public announcements right now.</p> : (
            <ul className="space-y-3">
              {announcements.map((announcement) => (
                <li key={announcement.id} className="rounded-lg border border-slate-200 bg-white p-4">
                  <p className="font-medium">{announcement.isPinned ? "📌 " : ""}{announcement.title}</p>
                  <p className="mt-1 line-clamp-3 text-sm text-slate-600">{announcement.body}</p>
                  <p className="mt-2 text-xs text-slate-400">{announcement.campus?.name ?? "NIFES"} · {announcement.createdAt.toISOString().slice(0, 10)}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xl font-bold">Upcoming public programs</h2>
            <a href="/programs" className="text-sm text-[var(--nifes-blue)] hover:underline">All</a>
          </div>
          {programs.length === 0 ? <p className="text-sm text-slate-500">No public programs scheduled.</p> : (
            <ul className="space-y-3">
              {programs.map((program) => (
                <li key={program.id} className="rounded-lg border border-slate-200 bg-white p-4">
                  <p className="font-medium">{program.title}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {program.startsAt.toISOString().slice(0, 16).replace("T", " ")} · {program.venue ?? "Venue to be announced"}
                  </p>
                  <p className="text-xs text-slate-400">
                    {program.unit?.name ?? program.family?.identity.name ?? program.campus?.name ?? "NIFES"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
