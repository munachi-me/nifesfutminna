import Link from "next/link";
import { notFound } from "next/navigation";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { RichText } from "@/components/content/RichText";
import { Icon } from "@/components/dashboard/Icon";
import { StatusBadge } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { isEligibleForProgram } from "@/modules/programs/programs.service";
import { registerProgramAction } from "../../../actions";
import { PendingButton } from "@/components/PendingButton";
import { attachmentSummaries } from "@/lib/content/attachments";
import { ProgramImage } from "@/components/media/ProgramImage";

function dateLabel(date: Date) {
  return date.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
}

function timeLabel(date: Date) {
  return date.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });
}

export default async function MemberProgramDetail({ params }: { params: Promise<{ programId: string }> }) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { programId } = await params;
  const program = await prisma.program.findUnique({
    where: { id: programId },
    include: {
      campus: true,
      unit: true,
      family: { include: { identity: true } },
      dcgGroup: true,
      files: { where: { visibility: { not: "QUARANTINED" } } },
      announcement: { select: { files: { where: { visibility: { not: "QUARANTINED" } } } } },
      registrations: { where: { userId: actor.id } },
      _count: { select: { registrations: true } },
    },
  });
  if (!program || program.status === "DRAFT" || !(await isEligibleForProgram(actor.id, program))) notFound();

  const attachments = [...program.files, ...(program.announcement?.files ?? [])].filter(
    (file, index, all) => all.findIndex((candidate) => candidate.id === file.id) === index,
  );
  const audience = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES FUTMinna";
  const imageFile = attachments.find((file) => file.mimeType.startsWith("image/"));
  const registered = program.registrations.length > 0;

  return (
    <div className="space-y-4">
      <Link href="/dashboard/programs" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-link)] hover:underline">
        <Icon name="arrowLeft" className="h-3.5 w-3.5" /> All programs
      </Link>
      <article className="app-panel overflow-hidden">
        <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-[var(--app-border)] bg-[var(--app-surface-muted)]">
          <ProgramImage title={program.title} src={imageFile ? `/api/files/${imageFile.id}` : null} priority sizes="(min-width: 1024px) 900px, 100vw" />
        </div>
        <div className="app-panel-header">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">
            <span>{audience}</span>
            <span aria-hidden>·</span>
            <span>{program.scope.toLowerCase()}</span>
            <StatusBadge status={program.status} />
          </div>
        </div>
        <div className="p-5 sm:p-6">
          <h1 className="text-xl font-semibold tracking-tight text-[var(--app-text)] sm:text-2xl">{program.title}</h1>
          <div className="mt-4 grid gap-3 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] p-3 text-xs text-[var(--app-text-secondary)] sm:grid-cols-3">
            <p><span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Date</span>{dateLabel(program.startsAt)}</p>
            <p><span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Time</span>{timeLabel(program.startsAt)} WAT</p>
            <p><span className="block text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Venue</span>{program.venue ?? "To be announced"}</p>
          </div>
          {program.description ? (
            <div className="mt-5 text-sm leading-7 text-[var(--app-text-secondary)]">
              <RichText value={program.description} />
            </div>
          ) : null}
          {attachments.length ? (
            <div className="mt-6 border-t border-[var(--app-border)] pt-5">
              <h2 className="text-xs font-semibold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Program media</h2>
              <div className="mt-3"><AttachmentGallery files={attachmentSummaries(attachments)} variant="full" tone="app" /></div>
            </div>
          ) : null}
          <div className="mt-6 flex flex-wrap items-center gap-3 border-t border-[var(--app-border)] pt-4 text-xs">
            <a href={`/api/programs/${program.id}/calendar`} className="font-semibold text-[var(--app-link)] hover:underline">Add to calendar</a>
            {program.capacity != null ? <span className="text-[var(--app-text-subtle)]">{program._count.registrations}/{program.capacity} registered</span> : null}
            {program.status !== "CANCELLED" && program.requiresRegistration ? (
              registered ? (
                <span className="inline-flex items-center gap-1 font-semibold text-emerald-700"><Icon name="check" className="h-3.5 w-3.5" /> Registered</span>
              ) : (
                <form action={registerProgramAction}>
                  <input type="hidden" name="programId" value={program.id} />
                  <PendingButton label="Register" pendingLabel="Registering…" className="px-3 py-1.5 text-xs" />
                </form>
              )
            ) : null}
          </div>
        </div>
      </article>
    </div>
  );
}
