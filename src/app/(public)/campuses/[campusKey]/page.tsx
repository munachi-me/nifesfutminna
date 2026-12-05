import { notFound } from "next/navigation";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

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

  return (
    <div className="space-y-8">
      <div>
        <p className="text-sm uppercase tracking-widest text-slate-400">{campus.key} campus</p>
        <h1 className="text-3xl font-bold">{campus.name}</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          Public campus information. Member contact details, private attendance and restricted records require a signed-in account with the right permissions.
        </p>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Units">
          <ul className="list-disc pl-5 text-sm">
            {campus.units.map((unit) => (
              <li key={unit.id}>{unit.name}{unit.alias ? ` — ${unit.alias}` : ""} · {unit.headDesignation}</li>
            ))}
          </ul>
        </Card>
        <Card title="Families">
          <ul className="list-disc pl-5 text-sm">
            {campus.campusFamilies.map((family) => (
              <li key={family.id}>{family.identity.name} ({family.identity.level}L){family.identity.level === "500" ? " · FYB Cord" : ""}</li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Main House Executive Council">
        <ul className="grid gap-2 text-sm sm:grid-cols-2">
          {campus.leadershipPositions.map((position) => (
            <li key={position.id}>
              <span className="font-medium">{position.title}:</span>{" "}
              {position.assignments.map((assignment) => assignment.user.name).join(", ") || "Vacant"}
            </li>
          ))}
        </ul>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-2 text-lg font-bold">Upcoming public programs</h2>
          {programs.length === 0 ? <EmptyState message="No public programs scheduled." /> : (
            <ul className="space-y-2 text-sm">
              {programs.map((program) => (
                <li key={program.id} className="rounded-md border border-slate-200 bg-white p-3">
                  <p className="font-medium">{program.title}</p>
                  <p className="text-xs text-slate-500">{program.startsAt.toISOString().slice(0, 16).replace("T", " ")} · {program.venue ?? "Venue TBA"}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div>
          <h2 className="mb-2 text-lg font-bold">Campus announcements</h2>
          {announcements.length === 0 ? <EmptyState message="No public campus announcements." /> : (
            <ul className="space-y-2 text-sm">
              {announcements.map((announcement) => (
                <li key={announcement.id} className="rounded-md border border-slate-200 bg-white p-3">
                  <p className="font-medium">{announcement.title}</p>
                  <p className="mt-1 line-clamp-3 text-xs text-slate-600">{announcement.body}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
