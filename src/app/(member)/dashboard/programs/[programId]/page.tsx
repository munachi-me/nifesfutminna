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

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div className="border-t border-[var(--app-border)] py-2.5 first:border-t-0 first:pt-0">
      <dt className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{label}</dt>
      <dd className="mt-1 text-xs font-semibold leading-5 text-[var(--app-text)]">{value}</dd>
    </div>
  );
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
      announcement: { select: { id: true, title: true, status: true, files: { where: { visibility: { not: "QUARANTINED" } } } } },
      registrations: { where: { userId: actor.id } },
      attendanceSessions: {
        orderBy: { windowStart: "desc" },
        include: { records: { where: { userId: actor.id } } },
      },
      _count: { select: { registrations: true } },
    },
  });
  if (!program || program.status === "DRAFT" || !(await isEligibleForProgram(actor.id, program))) notFound();

  const attachments = [...program.files, ...(program.announcement?.files ?? [])].filter(
    (file, index, all) => all.findIndex((candidate) => candidate.id === file.id) === index,
  );
  const audience = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES FUTMinna";
  const imageFile = attachments.find((file) => file.mimeType.startsWith("image/"));
  const mediaFiles = attachments.filter((file) => file.id !== imageFile?.id);
  const registered = program.registrations.length > 0;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link href="/dashboard/programs" className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--app-link)] hover:underline">
          <Icon name="arrowLeft" className="h-3.5 w-3.5" /> All programs
        </Link>
        <a href={`/api/programs/${program.id}/calendar`} className="text-xs font-semibold text-[var(--app-link)] hover:underline">Add to calendar</a>
      </div>

      <article className="app-panel overflow-hidden">
        <div className="grid lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
          <div className="relative aspect-[16/10] w-full overflow-hidden bg-[var(--app-surface-muted)] lg:aspect-auto lg:min-h-[330px]">
            {imageFile ? (
              <a href={`/api/files/${imageFile.id}`} target="_blank" rel="noreferrer" aria-label={`Open image ${imageFile.originalName}`} className="absolute inset-0 z-10 block">
                <ProgramImage title={program.title} src={`/api/files/${imageFile.id}`} priority fit="contain" sizes="(min-width: 1024px) 560px, 100vw" />
              </a>
            ) : (
              <ProgramImage title={program.title} src={null} priority fit="contain" sizes="(min-width: 1024px) 560px, 100vw" />
            )}
            <div className="absolute left-3 top-3 z-20 flex flex-wrap items-center gap-2 sm:left-4 sm:top-4">
              <StatusBadge status={program.status} />
              <span className="rounded-full border border-[var(--app-border)] bg-[var(--app-surface)]/95 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-secondary)] shadow-sm backdrop-blur-sm">
                {program.scope.toLowerCase()}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-center p-4 sm:p-6">
            <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-[var(--app-brand-text)]">{audience}</p>
            <h1 className="mt-1.5 text-2xl font-semibold leading-tight tracking-tight text-[var(--app-text)] sm:text-3xl">{program.title}</h1>

            <dl className="mt-4">
              <Fact label="Date" value={dateLabel(program.startsAt)} />
              <Fact label="Time" value={`${timeLabel(program.startsAt)}${program.endsAt ? ` – ${timeLabel(program.endsAt)}` : ""} WAT`} />
              <Fact label="Venue" value={program.venue ?? "To be announced"} />
              <Fact label="Campus" value={program.campus?.name ?? "Both campuses"} />
            </dl>

            <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[var(--app-border)] pt-4 text-xs">
              {program.status !== "CANCELLED" && program.requiresRegistration ? (
                registered ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 font-semibold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-200"><Icon name="check" className="h-3.5 w-3.5" /> Registered</span>
                ) : (
                  <form action={registerProgramAction}>
                    <input type="hidden" name="programId" value={program.id} />
                    <PendingButton label="Register" pendingLabel="Registering…" className="px-3 py-1.5 text-xs" />
                  </form>
                )
              ) : null}
              {program.capacity != null ? <span className="text-[var(--app-text-subtle)]">{program._count.registrations}/{program.capacity} registered</span> : null}
            </div>
          </div>
        </div>
      </article>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_280px]">
        <div className="space-y-4">
          <section className="app-panel p-5 sm:p-6">
            <h2 className="text-sm font-semibold text-[var(--app-text)]">About this program</h2>
            {program.description ? (
              <RichText value={program.description} className="mt-3 text-sm leading-7 text-[var(--app-text-secondary)]" />
            ) : (
              <p className="mt-3 text-sm text-[var(--app-text-muted)]">Full program details will be shared by the organising team.</p>
            )}
          </section>

          {program.attendanceSessions.length > 0 ? (
            <section className="app-panel p-5 sm:p-6">
              <h2 className="text-sm font-semibold text-[var(--app-text)]">Your attendance</h2>
              <p className="mt-1 text-xs text-[var(--app-text-muted)]">Only you and authorised administrators can see these records.</p>
              <ul className="mt-4 divide-y divide-[var(--app-border)]">
                {program.attendanceSessions.map((session) => {
                  const record = session.records[0];
                  return (
                    <li key={session.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[var(--app-text)]">{session.title ?? "Attendance session"}</p>
                        <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">{dateLabel(session.windowStart)} · {timeLabel(session.windowStart)}–{timeLabel(session.windowEnd)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={session.status} />
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${record?.status === "PRESENT" ? "bg-emerald-50 text-emerald-700" : record?.status === "EXCUSED" ? "bg-amber-50 text-amber-700" : record?.status === "ABSENT" ? "bg-red-50 text-red-700" : "bg-[var(--app-surface-muted)] text-[var(--app-text-muted)]"}`}>
                          {record?.status?.toLowerCase() ?? "not marked"}
                        </span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : null}

          {program.announcement ? (
            <section className="app-panel p-5 sm:p-6">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Linked announcement</p>
              <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[var(--app-text)]">{program.announcement.title}</h2>
                <StatusBadge status={program.announcement.status} />
              </div>
              <Link href={`/dashboard/announcements/${program.announcement.id}`} className="mt-2 inline-flex text-xs font-semibold text-[var(--app-link)] hover:underline">Read announcement →</Link>
            </section>
          ) : null}

          {mediaFiles.length ? (
            <section className="app-panel p-5 sm:p-6">
              <h2 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Program media</h2>
              <div className="mt-3"><AttachmentGallery files={attachmentSummaries(mediaFiles)} variant="full" tone="app" /></div>
            </section>
          ) : null}
        </div>

        <aside className="space-y-3">
          <section className="app-panel p-4">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Program information</h2>
            <dl className="mt-3 space-y-3 text-xs">
              <div><dt className="font-semibold text-[var(--app-text)]">Campus</dt><dd className="mt-0.5 text-[var(--app-text-muted)]">{program.campus?.name ?? "Both campuses"}</dd></div>
              <div><dt className="font-semibold text-[var(--app-text)]">Audience</dt><dd className="mt-0.5 text-[var(--app-text-muted)]">{audience}</dd></div>
              <div><dt className="font-semibold text-[var(--app-text)]">Registration</dt><dd className="mt-0.5 text-[var(--app-text-muted)]">{program.requiresRegistration ? "Required" : "Not required"}</dd></div>
              <div><dt className="font-semibold text-[var(--app-text)]">Capacity</dt><dd className="mt-0.5 text-[var(--app-text-muted)]">{program.capacity ?? "Not set"}</dd></div>
            </dl>
          </section>
          <section className="app-panel p-4">
            <h2 className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Stay updated</h2>
            <p className="mt-2 text-xs leading-5 text-[var(--app-text-muted)]">Schedule changes and attendance notices appear in your notifications.</p>
            <Link href="/dashboard/notifications" className="mt-3 inline-flex text-xs font-semibold text-[var(--app-link)] hover:underline">Notifications →</Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
