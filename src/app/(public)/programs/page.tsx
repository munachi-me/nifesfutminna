import { prisma } from "@/lib/db/client";
import { EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function PublicPrograms() {
  const now = new Date();
  const programs = await prisma.program.findMany({
    where: { visibility: "PUBLIC", status: { in: ["SCHEDULED", "ONGOING"] }, startsAt: { gte: now } },
    include: { campus: true, unit: true, family: { include: { identity: true } }, dcgGroup: true },
    orderBy: { startsAt: "asc" },
    take: 50,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-bold">Public programs</h1>
      <p className="text-sm text-slate-600">Upcoming programs marked public. Members see the full campus, unit, family and DCG calendar after signing in.</p>
      {programs.length === 0 ? <EmptyState message="No public programs are currently published." /> : (
        <ul className="space-y-3">
          {programs.map((program) => (
            <li key={program.id} className="rounded-lg border border-slate-200 bg-white p-5">
              <p className="text-lg font-semibold">{program.title}</p>
              {program.description ? <p className="mt-1 text-sm text-slate-600">{program.description}</p> : null}
              <p className="mt-2 text-sm text-slate-700">
                {program.startsAt.toISOString().slice(0, 16).replace("T", " ")} · {program.venue ?? "Venue to be announced"}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES"} · {program.scope.toLowerCase()}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
