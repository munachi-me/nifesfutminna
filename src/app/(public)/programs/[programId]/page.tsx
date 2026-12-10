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

  return (
    <article className="py-12 sm:py-16">
      <Container className="relative max-w-4xl">
        <div className="absolute right-3 top-3 z-10 sm:right-5 sm:top-5">
          <PublicBackLink fallback="/programs" label="All programs" tone="overlay" />
        </div>
        <div className="overflow-hidden rounded-2xl border border-[#111016]/12 bg-[#faf7f0]">
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#ece4d6]">
            <ProgramImage title={program.title} src={imageFile ? `/api/files/${imageFile.id}` : null} priority fit="contain" sizes="(min-width: 1024px) 896px, 100vw" />
          </div>
          <div className="p-5 sm:p-8">
          <div className="flex flex-wrap items-center gap-2 text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#c2186f]">
            <span>{audience}</span>
            <span className="text-[#8b8490]">·</span>
            <span className="text-[#6c6570]">{program.scope.toLowerCase()}</span>
          </div>
          <h1 className="mt-3 font-display text-4xl font-extrabold leading-[1.03] tracking-[-0.045em] text-[#111016] sm:text-5xl">{program.title}</h1>
          <div className="mt-5 grid gap-2 text-sm text-[#5c5661] sm:grid-cols-3">
            <p><span className="block text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#8b8490]">Date</span>{dateLabel(program.startsAt)}</p>
            <p><span className="block text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#8b8490]">Time</span>{timeLabel(program.startsAt)} WAT</p>
            <p><span className="block text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#8b8490]">Venue</span>{program.venue ?? "To be announced"}</p>
          </div>
          {program.description ? (
            <div className="rich-text mt-7 border-t border-[#111016]/10 pt-6 text-[#3f3944]">
              <RichText value={program.description} className="rich-text text-sm leading-7 sm:text-base sm:leading-8" />
            </div>
          ) : null}
          {program.files.length ? (
            <div className="mt-7 border-t border-[#111016]/10 pt-6">
              <h2 className="text-sm font-bold text-[#111016]">Program media</h2>
              <div className="mt-3"><AttachmentGallery files={attachmentSummaries(program.files)} variant="full" tone="public" /></div>
            </div>
          ) : null}
          </div>
        </div>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link href="/login" className="public-btn public-btn-dark">Member login</Link>
          <Link href="/programs" className="public-btn public-btn-ghost">Back to programs</Link>
        </div>
      </Container>
    </article>
  );
}
