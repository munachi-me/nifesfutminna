import Link from "next/link";
import { AttachmentGallery, type AttachmentFile } from "@/components/content/AttachmentGallery";
import { richTextToPlainText } from "@/lib/content/rich-text";
import { attachmentSummaries } from "@/lib/content/attachments";

export interface PublicProgramCardData {
  id: string;
  title: string;
  description: string | null;
  startsAt: Date;
  venue: string | null;
  scope: string;
  campus: { name: string } | null;
  unit: { name: string } | null;
  family: { identity: { name: string } } | null;
  dcgGroup: { name: string } | null;
  files: AttachmentFile[];
}

function dateParts(date: Date) {
  return {
    day: date.toLocaleDateString("en-NG", { day: "2-digit", timeZone: "Africa/Lagos" }),
    month: date.toLocaleDateString("en-NG", { month: "short", timeZone: "Africa/Lagos" }).toUpperCase(),
    time: date.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }),
    weekday: date.toLocaleDateString("en-NG", { weekday: "short", timeZone: "Africa/Lagos" }),
  };
}

export function PublicProgramCard({ program }: { program: PublicProgramCardData }) {
  const date = dateParts(program.startsAt);
  const audience = program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? program.campus?.name ?? "NIFES FUTMinna";

  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-2xl border border-[#111016]/12 bg-[#faf7f0] transition hover:border-[#c2186f]/35">
      {program.files.length ? (
        <div className="border-b border-[#111016]/10 p-2.5">
          <AttachmentGallery files={attachmentSummaries(program.files)} variant="card" tone="public" />
        </div>
      ) : null}
      <div className="flex flex-1 flex-col p-5">
        <div className="flex items-start gap-3">
          <div className="grid w-12 shrink-0 place-items-center rounded-lg border border-[#111016]/15 bg-[#f1ece2] py-1.5 text-center leading-none">
            <span className="text-lg font-extrabold tracking-[-0.03em] text-[#111016]">{date.day}</span>
            <span className="mt-1 text-[8px] font-extrabold tracking-[0.12em] text-[#6c6570]">{date.month}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-[#c2186f]">{date.weekday} · {date.time} WAT</p>
            <p className="mt-1 truncate text-[11px] font-semibold text-[#6c6570]">{audience}</p>
          </div>
        </div>
        <h3 className="mt-3 font-display text-xl font-extrabold leading-tight tracking-[-0.03em] text-[#111016]">{program.title}</h3>
        <p className="mt-1 text-xs font-medium text-[#6c6570]">{program.venue ?? "Venue to be announced"}</p>
        {program.description ? <p className="mt-3 line-clamp-3 text-sm leading-6 text-[#5c5661]">{richTextToPlainText(program.description, 220)}</p> : null}
        <div className="mt-auto flex items-center justify-between gap-3 border-t border-[#111016]/10 pt-4">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#8b8490]">{program.scope.toLowerCase()}</span>
          <Link href={`/programs/${program.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-[#c2186f] hover:text-[#111016]">
            View program <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
