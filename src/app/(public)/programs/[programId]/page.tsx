import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { ProgramImage } from "@/components/media/ProgramImage";
import { RichText } from "@/components/content/RichText";
import { Container } from "@/components/public/Container";
import { PublicBackLink } from "@/components/navigation/PublicBackLink";
import { findFirstAcross } from "@/lib/db/cross-campus";
import { pageMetadata } from "@/lib/seo";
import { attachmentSummaries } from "@/lib/content/attachments";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ programId: string }> }): Promise<Metadata> {
  const { programId } = await params;
  const program = await findFirstAcross((db) => db.program.findFirst({
    where: { id: programId, visibility: "PUBLIC", status: { in: ["SCHEDULED", "ONGOING"] } },
    select: { title: true },
  }));
  return pageMetadata({
    title: program?.title ?? "Program",
    description: program ? `${program.title} — a NIFES FUTMinna program.` : "A NIFES FUTMinna program.",
    path: `/programs/${programId}`,
  });
}

function dateLabel(date: Date) {
  return date.toLocaleDateString("en-NG", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Africa/Lagos" });
}

function timeLabel(date: Date) {
  return date.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });
}

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="min-w-0 rounded-xl border border-[#111016]/10 bg-[#f1ece2] px-3 py-2.5">
      <dt className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#8b8490]">{label}</dt>
      <dd className="mt-1 text-xs font-semibold leading-5 text-[#111016]">{value}</dd>
    </div>
  );
}

export default async function PublicProgramDetail({ params }: { params: Promise<{ programId: string }> }) {
  const { programId } = await params;
  const program = await findFirstAcross((db) => db.program.findFirst({
    where: { id: programId, visibility: "PUBLIC", status: { in: ["SCHEDULED", "ONGOING"] } },
    include: {
      campus: true,
      unit: true,
      family: { include: { identity: true } },
      dcgGroup: true,
      files: { where: { visibility: "PUBLIC" } },
    },
  }));
  if (!program) notFound();

  const audience = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES FUTMinna";
  const imageFile = program.files.find((file) => file.mimeType.startsWith("image/"));
  const mediaFiles = program.files.filter((file) => file.id !== imageFile?.id);

  return (
    <article className="pb-12 pt-6 sm:pb-16 sm:pt-8">
      <Container className="max-w-5xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <PublicBackLink fallback="/programs" label="All programs" />
          <Link href="/programs" className="text-xs font-bold text-[#c2186f] hover:text-[#111016]">Browse all programs →</Link>
        </div>

        <section className="overflow-hidden rounded-3xl border border-[#111016]/12 bg-[#faf7f0] shadow-[0_20px_60px_-40px_rgba(17,16,22,0.35)]">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#ece4d6] sm:aspect-[2/1]">
            {imageFile ? (
              <a href={`/api/files/${imageFile.id}`} target="_blank" rel="noreferrer" aria-label={`Open image ${imageFile.originalName}`} className="absolute inset-0 z-10 block">
                <ProgramImage title={program.title} src={`/api/files/${imageFile.id}`} priority fit="contain" sizes="(min-width: 1024px) 960px, 100vw" />
              </a>
            ) : (
              <ProgramImage title={program.title} src={null} priority fit="contain" sizes="(min-width: 1024px) 960px, 100vw" />
            )}
            <div className="absolute left-4 top-4 z-20 flex flex-wrap items-center gap-2 sm:left-5 sm:top-5">
              <span className="rounded-full border border-[#111016]/10 bg-[#faf7f0]/95 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#111016] shadow-sm backdrop-blur-sm">
                {program.status.toLowerCase()}
              </span>
              <span className="rounded-full border border-white/20 bg-[#111016]/80 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-white shadow-sm backdrop-blur-sm">
                {program.scope.toLowerCase()}
              </span>
            </div>
          </div>

          <div className="p-5 sm:p-7">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[#c2186f]">{audience}</p>
            <h1 className="mt-2 max-w-3xl font-display text-3xl font-extrabold leading-[1.03] tracking-[-0.045em] text-[#111016] sm:text-5xl">{program.title}</h1>

            <dl className="mt-5 grid gap-2 sm:grid-cols-3">
              <Meta label="Date" value={dateLabel(program.startsAt)} />
              <Meta label="Time" value={`${timeLabel(program.startsAt)}${program.endsAt ? ` – ${timeLabel(program.endsAt)}` : ""} WAT`} />
              <Meta label="Venue" value={program.venue ?? "To be announced"} />
            </dl>

            <div className="mt-5 flex flex-wrap items-center gap-2.5">
              <a href={`/api/programs/${program.id}/calendar`} className="public-btn public-btn-dark">Add to calendar</a>
              <Link href="/login" className="public-btn public-btn-outline">Member login</Link>
            </div>
          </div>
        </section>

        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_260px]">
          <section className="rounded-2xl border border-[#111016]/12 bg-[#faf7f0] p-5 sm:p-6">
            <h2 className="font-display text-xl font-extrabold tracking-[-0.03em] text-[#111016]">About this program</h2>
            {program.description ? (
              <RichText value={program.description} className="rich-text mt-3 text-sm leading-7 text-[#3f3944] sm:text-[15px] sm:leading-8" />
            ) : (
              <p className="mt-3 text-sm leading-7 text-[#5c5661]">Full program details will be shared by the organising team.</p>
            )}

            {mediaFiles.length > 0 ? (
              <div className="mt-6 border-t border-[#111016]/10 pt-5">
                <h3 className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#8b8490]">Program media</h3>
                <div className="mt-3"><AttachmentGallery files={attachmentSummaries(mediaFiles)} variant="full" tone="public" /></div>
              </div>
            ) : null}
          </section>

          <aside className="space-y-3">
            <section className="rounded-2xl bg-[#111016] p-4 text-white">
              <p className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#ff9bce]">Member access</p>
              <p className="mt-2 text-sm leading-6 text-white/80">Sign in to register, check in and see programs for your campus, unit or forum.</p>
              <Link href="/login" className="mt-3 inline-flex text-xs font-bold text-white hover:text-[#ff9bce]">Member login →</Link>
            </section>
            <section className="rounded-2xl border border-[#111016]/12 bg-[#faf7f0] p-4">
              <h2 className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#8b8490]">Stay updated</h2>
              <p className="mt-2 text-xs leading-5 text-[#5c5661]">Public announcements and schedule changes appear on the announcements page.</p>
              <Link href="/announcements" className="mt-3 inline-flex text-xs font-bold text-[#c2186f] hover:text-[#111016]">Announcements →</Link>
            </section>
          </aside>
        </div>
      </Container>
    </article>
  );
}
