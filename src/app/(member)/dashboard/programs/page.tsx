import { richTextToPlainText } from "@/lib/content/rich-text";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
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
    <div className="space-y-5">
      <PageHeader
        eyebrow="Programs"
        title="Gather, grow and serve"
        description="Campus, unit, family and DCG programs available to you."
      />
      {registered === "1" ? <Notice tone="success">You’re registered. We’ll see you there.</Notice> : null}
      {error ? <Notice tone="error">Could not register ({error}).</Notice> : null}
      <div className="space-y-3">
        {programs.length === 0 ? <EmptyState message="No upcoming programs for you yet." /> : programs.map((program) => (
          <Card key={program.id} title={program.title}>
            <p className="text-sm text-[var(--app-text-muted)]">
              {program.scope.toLowerCase()} · {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus"} ·{" "}
              {program.startsAt.toLocaleString("en-NG", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" })} WAT
              {program.venue ? ` · ${program.venue}` : ""}
            </p>
            {program.description ? <p className="mt-1 line-clamp-3 text-sm text-[var(--app-text-secondary)]">{richTextToPlainText(program.description, 320)}</p> : null}
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[var(--app-text-muted)]">
              <span>{program.visibility === "PUBLIC" ? "Public" : "Members"}</span>
              {program.capacity != null ? <span>{program._count.registrations}/{program.capacity} registered</span> : null}
              <a
                href={`/api/programs/${program.id}/calendar`}
                className="font-semibold text-[var(--app-link)] hover:underline"
              >
                Add to calendar
              </a>
              {program.requiresRegistration ? (
                program.registrations.length > 0 ? (
                  <span className="text-green-700">Registered</span>
                ) : (
                  <form action={registerProgramAction}>
                    <input type="hidden" name="programId" value={program.id} />
                    <button className="rounded-lg bg-[var(--app-brand-solid)] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[var(--app-brand-solid-hover)]">Register</button>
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
