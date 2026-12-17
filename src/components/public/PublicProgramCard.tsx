import Link from "next/link";
import { ProgramImage } from "@/components/media/ProgramImage";
import { richTextToPlainText } from "@/lib/content/rich-text";
import type { AttachmentFile } from "@/components/content/AttachmentGallery";

export interface PublicProgramCardData {
  id: string;
  title: string;
  startsAt: Date;
  venue: string | null;
  scope: string;
  status: string;
  campus: { name: string } | null;
  unit: { name: string } | null;
  family: { identity: { name: string } } | null;
  dcgGroup: { name: string } | null;
  description: string | null;
  files: AttachmentFile[];
}

function dateParts(date: Date) {
  return {
    weekday: date.toLocaleDateString("en-NG", { weekday: "short", timeZone: "Africa/Lagos" }),
    day: date.toLocaleDateString("en-NG", { day: "2-digit", timeZone: "Africa/Lagos" }),
    month: date.toLocaleDateString("en-NG", { month: "short", timeZone: "Africa/Lagos" }),
    time: date.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }),
  };
}

export function PublicProgramCard({ program }: { program: PublicProgramCardData }) {
  const audience = program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES FUTMinna";
  const imageFile = program.files.find((file) => file.mimeType.startsWith("image/"));
  const date = dateParts(program.startsAt);

  return (
    <article
      data-public-program
      className="group relative flex h-full min-w-0 flex-col overflow-hidden rounded-[1.35rem] border border-[#111016]/12 bg-[#faf7f0] shadow-[0_1px_2px_rgba(17,16,22,0.03)] transition duration-300 hover:-translate-y-1 hover:border-[#c2186f]/30 hover:shadow-[0_24px_55px_-36px_rgba(17,16,22,0.45)]"
    >
      <div className="relative aspect-[16/10] overflow-hidden bg-[#ece4d6]">
        {imageFile ? (
          <Link
            href={`/programs/${program.id}`}
            aria-label={`Open image ${imageFile.originalName}`}
            className="absolute inset-0 z-10 block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#c2186f]"
          >
            <ProgramImage
              title={program.title}
              src={`/api/files/${imageFile.id}`}
              fit="cover"
              sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
              className="transition duration-700 group-hover:scale-[1.035]"
            />
          </Link>
        ) : (
          <ProgramImage
            title={program.title}
            src={null}
            fit="cover"
            sizes="(min-width: 1024px) 30vw, (min-width: 640px) 50vw, 100vw"
            className="transition duration-700 group-hover:scale-[1.02]"
          />
        )}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-start justify-between gap-2 p-3">
          <span className="rounded-full border border-white/20 bg-[#111016]/80 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.14em] text-white backdrop-blur-sm">
            {program.scope.toLowerCase()}
          </span>
          <span className="rounded-full bg-[#faf7f0]/95 px-2.5 py-1 text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#111016] shadow-sm backdrop-blur-sm">
            {program.status.toLowerCase()}
          </span>
        </div>
        <div className="pointer-events-none absolute bottom-3 left-3 z-20 flex items-end gap-2 rounded-xl border border-white/15 bg-[#faf7f0]/95 px-3 py-2 shadow-lg backdrop-blur">
          <span className="font-display text-2xl font-extrabold leading-none tracking-[-0.05em] text-[#111016]">{date.day}</span>
          <span className="pb-0.5 text-[9px] font-extrabold uppercase leading-3 tracking-[0.14em] text-[#6c6570]">
            {date.weekday}<br />{date.month}
          </span>
        </div>
      </div>

      <div className="flex flex-1 flex-col p-4 sm:p-5">
        <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[#b01360]">
          {audience}{program.campus ? ` · ${program.campus.name}` : ""}
        </p>
        <h3 className="mt-1.5 line-clamp-2 font-display text-xl font-extrabold leading-[1.08] tracking-[-0.035em] text-[#111016]">
          {program.title}
        </h3>
        {program.description ? (
          <p className="mt-2 line-clamp-2 text-xs leading-5 text-[#5c5661]">
            {richTextToPlainText(program.description, 220)}
          </p>
        ) : null}
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-semibold text-[#6c6570]">
          <span>{date.time} WAT</span>
          <span aria-hidden className="text-[#c2186f]">·</span>
          <span className="truncate">{program.venue ?? "Venue to be announced"}</span>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#111016]/10 pt-3">
          <Link
            href={`/programs/${program.id}`}
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#c2186f] transition hover:text-[#111016]"
          >
            View program <span aria-hidden className="transition group-hover:translate-x-0.5">→</span>
          </Link>
          <span className="text-[9px] font-extrabold uppercase tracking-[0.14em] text-[#8b8490]">{program.scope.toLowerCase()}</span>
        </div>
      </div>
    </article>
  );
}
