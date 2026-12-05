import Link from "next/link";
import { prisma } from "@/lib/db/client";

export const dynamic = "force-dynamic";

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

  const totalUnits = campuses.reduce((sum, campus) => sum + campus._count.units, 0);
  const totalFamilies = campuses.reduce((sum, campus) => sum + campus._count.campusFamilies, 0);
  const totalMembers = campuses.reduce((sum, campus) => sum + campus._count.members, 0);

  return (
    <div className="space-y-16">
      <section className="relative overflow-hidden rounded-[2rem] bg-[#2f2f86] px-6 py-12 text-white shadow-[0_30px_80px_-40px_rgb(47_47_134_/_0.8)] sm:px-10 sm:py-16">
        <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[var(--nifes-pink)]/25 blur-3xl" aria-hidden />
        <div className="pointer-events-none absolute -bottom-32 left-1/3 h-80 w-80 rounded-full bg-indigo-400/20 blur-3xl" aria-hidden />
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.07]"
          style={{
            backgroundImage:
              "linear-gradient(rgb(255 255 255) 1px, transparent 1px), linear-gradient(90deg, rgb(255 255 255) 1px, transparent 1px)",
            backgroundSize: "48px 48px",
          }}
          aria-hidden
        />

        <div className="relative grid items-center gap-10 lg:grid-cols-[1.5fr_1fr]">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-semibold uppercase tracking-[0.16em] text-white/85">
              <span className="h-1.5 w-1.5 rounded-full bg-[var(--nifes-pink)]" aria-hidden />
              One fellowship · two campuses
            </p>
            <h1 className="mt-5 max-w-2xl text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">
              NIFES <span className="text-white/90">FUTMinna</span>
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-indigo-100/90 sm:text-lg">
              A single home for the fellowship at Gidan Kwano and Bosso — programs, announcements, units,
              families and campus leadership.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="rounded-xl bg-white px-5 py-3 text-sm font-semibold text-[#2f2f86] shadow-sm transition hover:bg-indigo-50"
              >
                Create member account
              </Link>
              <Link
                href="/programs"
                className="rounded-xl border border-white/25 bg-white/5 px-5 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                See programs
              </Link>
              <Link
                href="/services/request"
                className="rounded-xl px-5 py-3 text-sm font-semibold text-indigo-100 transition hover:text-white"
              >
                Request a service →
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-md">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-indigo-200">Fellowship at a glance</p>
            <div className="mt-4 grid grid-cols-2 gap-3">
              {[
                ["Campuses", campuses.length],
                ["Units", totalUnits],
                ["Families", totalFamilies],
                ["Members", totalMembers],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl border border-white/10 bg-white/5 px-4 py-3">
                  <p className="text-2xl font-bold">{value}</p>
                  <p className="text-xs font-medium text-indigo-200">{label}</p>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs leading-5 text-indigo-200">
              General membership is active immediately. No administrator approval is required to join the fellowship.
            </p>
          </div>
        </div>
      </section>

      <section>
        <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--nifes-pink)]">Our campuses</p>
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Two campuses, one fellowship</h2>
          </div>
          <Link href="/campuses" className="text-sm font-semibold text-brand transition hover:text-brand-dark">
            All campuses →
          </Link>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          {campuses.map((campus) => (
            <Link
              key={campus.id}
              href={`/campuses/${campus.key.toLowerCase()}`}
              className="group relative overflow-hidden rounded-2xl border border-slate-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(15_23_42_/_0.04)] transition hover:-translate-y-0.5 hover:border-slate-300 hover:shadow-[0_24px_50px_-32px_rgb(15_23_42_/_0.4)]"
            >
              <span className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-brand to-[var(--nifes-pink)]" aria-hidden />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">{campus.key} campus</p>
                  <h3 className="mt-1 text-xl font-bold tracking-tight text-slate-900">{campus.name}</h3>
                </div>
                <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-soft text-sm font-bold text-brand">
                  {campus.key}
                </span>
              </div>
              <div className="mt-5 grid grid-cols-3 gap-2 border-t border-slate-100 pt-4 text-sm">
                <div><p className="font-bold text-slate-900">{campus._count.members}</p><p className="text-xs text-slate-500">Members</p></div>
                <div><p className="font-bold text-slate-900">{campus._count.units}</p><p className="text-xs text-slate-500">Units</p></div>
                <div><p className="font-bold text-slate-900">{campus._count.campusFamilies}</p><p className="text-xs text-slate-500">Families</p></div>
              </div>
              <p className="mt-4 text-sm font-semibold text-brand transition group-hover:text-brand-dark">
                Visit {campus.key} campus →
              </p>
            </Link>
          ))}
        </div>
      </section>

      <section className="grid gap-8 lg:grid-cols-2">
        <div>
          <div className="mb-4 flex items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--nifes-pink)]">Stay informed</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">Public announcements</h2>
            </div>
            <Link href="/announcements" className="text-sm font-semibold text-brand hover:text-brand-dark">All →</Link>
          </div>
          {announcements.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 text-sm text-slate-500">
              No public announcements right now.
            </p>
          ) : (
            <ul className="space-y-3">
              {announcements.map((announcement) => (
                <li key={announcement.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgb(15_23_42_/_0.04)]">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    {announcement.isPinned ? (
                      <span className="rounded-full bg-[var(--nifes-pink)]/10 px-2 py-0.5 font-semibold text-[var(--nifes-pink)]">Pinned</span>
                    ) : null}
                    <span>{announcement.campus?.name ?? "NIFES FUTMinna"}</span>
                    <span aria-hidden>·</span>
                    <time dateTime={announcement.createdAt.toISOString()}>{formatDate(announcement.createdAt)}</time>
                  </div>
                  <p className="mt-2 font-semibold tracking-tight text-slate-900">{announcement.title}</p>
                  <p className="mt-1 line-clamp-3 text-sm leading-6 text-slate-600">{announcement.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <div className="mb-4 flex items-end justify-between gap-2">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--nifes-pink)]">Gather with us</p>
              <h2 className="mt-1 text-xl font-bold tracking-tight text-slate-900">Upcoming public programs</h2>
            </div>
            <Link href="/programs" className="text-sm font-semibold text-brand hover:text-brand-dark">All →</Link>
          </div>
          {programs.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-slate-300 bg-white/60 p-6 text-sm text-slate-500">
              No public programs scheduled.
            </p>
          ) : (
            <ul className="space-y-3">
              {programs.map((program) => (
                <li key={program.id} className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_2px_rgb(15_23_42_/_0.04)]">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="rounded-full bg-brand-soft px-2 py-0.5 font-semibold text-brand">
                      {program.unit?.name ?? program.family?.identity.name ?? program.campus?.name ?? "NIFES"}
                    </span>
                    <span>{formatDateTime(program.startsAt)}</span>
                  </div>
                  <p className="mt-2 font-semibold tracking-tight text-slate-900">{program.title}</p>
                  <p className="mt-1 text-sm text-slate-600">{program.venue ?? "Venue to be announced"}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      <section className="rounded-[2rem] border border-slate-200/80 bg-white p-6 shadow-[0_1px_2px_rgb(15_23_42_/_0.04)] sm:p-8">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--nifes-pink)]">Get connected</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-900">Find your place in the fellowship</h2>
          <p className="mt-2 text-sm leading-6 text-slate-600">
            Join a unit, belong to your cohort family and grow with the campus community.
          </p>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {([
            ["Units", "Serve with Prayer, Bible Study, Ushering, Technical, Choir (TLH), Press, Evangelism, Drama or Academic.", "/units"],
            ["Families", "Every member belongs to a cohort family: Parah, Rehoboth, Glory, Beacon and the incoming 100L family.", "/families"],
            ["DCG", "Discipleship Care Groups currently meet at GK campus for teaching, care and accountability.", "/dcg"],
          ] as const).map(([title, body, href]) => (
            <Link
              key={title}
              href={href}
              className="group rounded-2xl border border-slate-200 bg-slate-50/60 p-5 transition hover:border-brand/30 hover:bg-brand-soft/40"
            >
              <h3 className="font-semibold tracking-tight text-slate-900">{title}</h3>
              <p className="mt-1 text-sm leading-6 text-slate-600">{body}</p>
              <p className="mt-3 text-sm font-semibold text-brand">Explore →</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
