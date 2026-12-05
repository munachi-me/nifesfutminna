import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { registerProgramAction } from "../../actions";

export default async function MemberPrograms({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; error?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { registered, error } = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      unitMemberships: { where: { status: "ACTIVE" } },
      familyMemberships: { where: { status: "ACTIVE" } },
      dcgMemberships: true,
    },
  });
  if (!user) return null;
  const unitIds = user.unitMemberships.map((m) => m.unitId);
  const familyIds = user.familyMemberships.map((m) => m.familyId);
  const dcgIds = user.dcgMemberships.map((m) => m.dcgGroupId);

  const programs = await prisma.program.findMany({
    where: {
      status: { in: ["SCHEDULED", "ONGOING"] },
      OR: [
        { scope: "CAMPUS", campusId: user.campusId ?? "none" },
        { scope: "UNIT", unitId: { in: unitIds.length ? unitIds : ["none"] } },
        { scope: "FAMILY", familyId: { in: familyIds.length ? familyIds : ["none"] } },
        { scope: "DCG", dcgGroupId: { in: dcgIds.length ? dcgIds : ["none"] } },
      ],
    },
    include: {
      unit: true,
      family: { include: { identity: true } },
      dcgGroup: true,
      registrations: { where: { userId: actor.id } },
      _count: { select: { registrations: true } },
    },
    orderBy: { startsAt: "asc" },
    take: 100,
  });

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-bold">Programs</h1>
      <p className="text-sm text-slate-600">Campus, unit, family and DCG programs you can attend.</p>
      {registered ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Registration confirmed.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Could not register ({error}).</p> : null}
      <div className="space-y-3">
        {programs.length === 0 ? <EmptyState message="No upcoming programs for you yet." /> : programs.map((program) => (
          <Card key={program.id} title={program.title}>
            <p className="text-sm text-slate-600">
              {program.scope.toLowerCase()} · {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus"} ·{" "}
              {program.startsAt.toISOString().slice(0, 16).replace("T", " ")}
              {program.venue ? ` · ${program.venue}` : ""}
            </p>
            {program.description ? <p className="mt-1 text-sm text-slate-700">{program.description}</p> : null}
            <div className="mt-2 flex items-center gap-3 text-xs text-slate-500">
              <span>{program.visibility === "PUBLIC" ? "Public" : "Members"}</span>
              {program.capacity != null ? <span>{program._count.registrations}/{program.capacity} registered</span> : null}
              {program.requiresRegistration ? (
                program.registrations.length > 0 ? (
                  <span className="text-green-700">Registered</span>
                ) : (
                  <form action={registerProgramAction}>
                    <input type="hidden" name="programId" value={program.id} />
                    <button className="rounded-md bg-[var(--nifes-blue)] px-2.5 py-1 text-xs font-medium text-white">Register</button>
                  </form>
                )
              ) : null}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
