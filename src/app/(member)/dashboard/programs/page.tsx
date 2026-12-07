import Link from "next/link";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { Icon } from "@/components/dashboard/Icon";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { richTextToPlainText } from "@/lib/content/rich-text";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { registerProgramAction } from "../../actions";
import { PendingButton } from "@/components/PendingButton";
import { attachmentSummaries } from "@/lib/content/attachments";

function dateParts(date: Date): { day: string; month: string; year: string } {
  return {
    day: date.toLocaleDateString("en-NG", { day: "2-digit", timeZone: "Africa/Lagos" }),
    month: date.toLocaleDateString("en-NG", { month: "short", timeZone: "Africa/Lagos" }).toUpperCase(),
    year: date.toLocaleDateString("en-NG", { year: "numeric", timeZone: "Africa/Lagos" }),
  };
}

function timeLabel(date: Date): string {
  return date.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });
}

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
      { scope: "CAMPUS" as const, campusId: user.campusId ?? "none" },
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
        description="Campus, unit, forum and DCG programs available to you."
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
          <ul>
            {programs.map((program) => {
              const date = dateParts(program.startsAt);
              const registeredAlready = program.registrations.length > 0;
              const attachments = [...program.files, ...(program.announcement?.files ?? [])].filter(
                (file, index, all) => all.findIndex((candidate) => candidate.id === file.id) === index,
              );
              return (
                <li key={program.id} className="border-b border-[var(--app-border)] p-4 last:border-b-0">
                  <div className="flex gap-3">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-md border border-[var(--app-border)] bg-[var(--app-surface-muted)] text-center leading-none">
                      <span className="block text-sm font-bold text-[var(--app-text)]">{date.day}</span>
                      <span className="mt-0.5 block text-[8px] font-bold tracking-wide text-[var(--app-text-muted)]">{date.month}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <Link href={`/dashboard/programs/${program.id}`} className="group inline-flex items-center gap-1.5 text-[14px] font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                            {program.title}
                            <Icon name="arrowRight" className="h-3 w-3 opacity-0 transition group-hover:opacity-100" />
                          </Link>
                          <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                            {timeLabel(program.startsAt)} WAT · {date.year}{program.venue ? ` · ${program.venue}` : ""}
                          </p>
                        </div>
                        <StatusBadge status={program.status} />
                      </div>
                      <p className="mt-1 text-[10px] font-medium uppercase tracking-wide text-[var(--app-text-subtle)]">
                        {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus"}
                      </p>
                      {program.description ? <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-[var(--app-text-secondary)]">{richTextToPlainText(program.description, 260)}</p> : null}
                      {attachments.length ? (
                        <div className="mt-2">
                          <AttachmentGallery files={attachmentSummaries(attachments)} variant="compact" tone="app" />
                        </div>
                      ) : null}
                      <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px]">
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
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
