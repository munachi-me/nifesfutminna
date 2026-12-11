import Link from "next/link";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { richTextToPlainText } from "@/lib/content/rich-text";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { registerProgramAction } from "../../actions";
import { PendingButton } from "@/components/PendingButton";
import { attachmentSummaries } from "@/lib/content/attachments";
import { ProgramCard, programImageId } from "@/components/programs/ProgramCard";

export default async function MemberPrograms({
  searchParams,
}: {
  searchParams: Promise<{ registered?: string; error?: string; view?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { registered, error, view } = await searchParams;
  const past = view === "past";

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
  const audience = {
    OR: [
      { scope: "BOTH_CAMPUSES" as const },
      { scope: "CAMPUS" as const },
      { scope: "UNIT" as const, unitId: { in: unitIds.length ? unitIds : ["none"] } },
      { scope: "FAMILY" as const, familyId: { in: familyIds.length ? familyIds : ["none"] } },
      { scope: "DCG" as const, dcgGroupId: { in: dcgIds.length ? dcgIds : ["none"] } },
    ],
  };

  const programs = await prisma.program.findMany({
    where: past
      ? { ...audience, OR: undefined, AND: [{ OR: audience.OR }, { OR: [{ startsAt: { lt: new Date() } }, { status: { in: ["COMPLETED", "CANCELLED"] } }] }] }
      : { ...audience, status: { in: ["SCHEDULED", "ONGOING"] }, startsAt: { gte: new Date() } },
    include: {
      campus: true,
      sessions: { include: { campus: true }, orderBy: { startsAt: "asc" } },
      unit: true,
      family: { include: { identity: true } },
      dcgGroup: true,
      files: { where: { visibility: { not: "QUARANTINED" } } },
      announcement: { select: { files: { where: { visibility: { not: "QUARANTINED" } } } } },
      registrations: { where: { userId: actor.id } },
      _count: { select: { registrations: true } },
    },
    orderBy: { startsAt: past ? "desc" : "asc" },
    take: 100,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Programs"
        title="Programs"
        description="Campus, forum, unit and DCG programs available to you."
      />
      {registered === "1" ? <Notice tone="success">You are registered. We will see you there.</Notice> : null}
      {error ? <Notice tone="error">Could not register ({error}).</Notice> : null}

      <section className="app-panel" aria-label="Programs">
        <div className="app-panel-header">
          <div className="flex items-center gap-1">
            <Link href="/dashboard/programs" aria-current={!past ? "page" : undefined} className={`rounded-md px-2.5 py-1 text-xs font-medium ${!past ? "bg-[var(--app-surface-strong)] text-[var(--app-text)]" : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"}`}>Upcoming</Link>
            <Link href="/dashboard/programs?view=past" aria-current={past ? "page" : undefined} className={`rounded-md px-2.5 py-1 text-xs font-medium ${past ? "bg-[var(--app-surface-strong)] text-[var(--app-text)]" : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"}`}>Past</Link>
          </div>
          <span className="text-[10px] text-[var(--app-text-subtle)]">{programs.length} program{programs.length === 1 ? "" : "s"}</span>
        </div>

        {programs.length === 0 ? (
          <EmptyState title={past ? "No past programs" : "No upcoming programs"} message={past ? "Completed programs will appear here." : "When a campus or group program is published, you will find it here."} />
        ) : (
          <div className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {programs.map((program) => {
              const registeredAlready = program.registrations.length > 0;
              const attachments = [...program.files, ...(program.announcement?.files ?? [])].filter(
                (file, index, all) => all.findIndex((candidate) => candidate.id === file.id) === index,
              );
              const programAudience = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? (program.scope === "BOTH_CAMPUSES" ? "Both campuses" : "Campus");
              const imageFile = attachments.find((file) => file.mimeType.startsWith("image/"));
              const firstSession = program.sessions[0];
              const campusLabel = program.scope === "BOTH_CAMPUSES"
                ? "Both campuses"
                : firstSession?.campus?.key ?? program.campus?.key ?? null;
              return (
                <ProgramCard
                  key={program.id}
                  href={`/dashboard/programs/${program.id}`}
                  actionLabel="View details"
                  imageFit="contain"
                  program={{
                    id: program.id,
                    title: program.title,
                    startsAt: firstSession?.startsAt ?? program.startsAt,
                    venue: firstSession?.venue ?? program.venue,
                    audience: programAudience,
                    campus: campusLabel,
                    scope: program.scope,
                    status: program.status,
                    imageId: imageFile?.id ?? programImageId(attachments),
                    imageName: imageFile?.originalName,
                    description: program.description ? richTextToPlainText(program.description, 220) : null,
                  }}
                  footer={
                    <div className="space-y-2">
                      {attachments.length ? (
                        <AttachmentGallery files={attachmentSummaries(attachments)} variant="compact" tone="app" />
                      ) : null}
                      <div className="flex flex-wrap items-center gap-3 text-[11px]">
                        {program.capacity != null ? <span className="text-[var(--app-text-subtle)]">{program._count.registrations}/{program.capacity} registered</span> : null}
                        <a href={`/api/programs/${program.id}/calendar`} className="font-semibold text-[var(--app-link)] hover:underline">Add to calendar</a>
                        {!past && program.requiresRegistration ? (
                          registeredAlready ? (
                            <span className="font-semibold text-emerald-700">Registered</span>
                          ) : (
                            <form action={registerProgramAction}>
                              <input type="hidden" name="programId" value={program.id} />
                              <PendingButton label="Register" pendingLabel="Registering…" className="px-2.5 py-1 text-[11px]" />
                            </form>
                          )
                        ) : null}
                      </div>
                    </div>
                  }
                />
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
