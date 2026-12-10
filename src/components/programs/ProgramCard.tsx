import Link from "next/link";
import type { ReactNode } from "react";
import { ProgramImage } from "@/components/media/ProgramImage";
import type { ImageFit } from "@/lib/images/presentation";

export interface ProgramCardData {
  id: string;
  title: string;
  startsAt: Date;
  venue?: string | null;
  audience?: string | null;
  scope?: string | null;
  status?: string | null;
  imageId?: string | null;
  imageName?: string | null;
  description?: string | null;
}

function dateParts(date: Date) {
  return {
    day: date.toLocaleDateString("en-NG", { day: "2-digit", timeZone: "Africa/Lagos" }),
    month: date.toLocaleDateString("en-NG", { month: "short", timeZone: "Africa/Lagos" }).toUpperCase(),
    weekday: date.toLocaleDateString("en-NG", { weekday: "short", timeZone: "Africa/Lagos" }),
    time: date.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }),
    year: date.toLocaleDateString("en-NG", { year: "numeric", timeZone: "Africa/Lagos" }),
  };
}

export function ProgramCard({
  program,
  href,
  tone = "app",
  actionLabel = "View details",
  footer,
  priority = false,
  imageFit = "cover",
}: {
  program: ProgramCardData;
  href: string;
  tone?: "app" | "public";
  actionLabel?: string;
  footer?: ReactNode;
  priority?: boolean;
  imageFit?: ImageFit;
}) {
  const publicTone = tone === "public";
  const date = dateParts(program.startsAt);
  const image = program.imageId ? `/api/files/${program.imageId}` : null;

  return (
    <article
      className={`group relative flex h-full flex-col overflow-hidden rounded-2xl border shadow-[0_1px_2px_rgba(17,16,22,0.04)] transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_30px_rgba(17,16,22,0.08)] ${
        publicTone ? "border-[#111016]/12 bg-[#faf7f0]" : "border-[var(--app-border)] bg-[var(--app-surface)]"
      }`}
    >
      <div className="relative aspect-[16/9] w-full overflow-hidden rounded-t-xl bg-[#ece4d6]">
        {image && publicTone ? (
          <a href={image} target="_blank" rel="noreferrer" aria-label={`Open image ${program.imageName ?? program.title}`} className="absolute inset-0 z-10 block">
            <ProgramImage title={program.title} src={image} priority={priority} fit={imageFit} className="transition duration-300 group-hover:scale-[1.015]" />
          </a>
        ) : (
          <ProgramImage title={program.title} src={image} priority={priority} fit={imageFit} className="transition duration-300 group-hover:scale-[1.015]" />
        )}
        {program.status ? (
          <span className={`absolute right-3 top-3 rounded-full px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.1em] shadow-sm ${
            publicTone ? "bg-[#faf7f0] text-[#111016]" : "bg-[var(--app-surface)] text-[var(--app-text)]"
          }`}>
            {program.status.toLowerCase()}
          </span>
        ) : null}
      </div>
      <div className="flex flex-1 flex-col gap-2.5 p-3.5">
        <div className="flex items-start gap-3">
          <div className={`grid w-10 shrink-0 place-items-center rounded-lg border py-1.5 text-center leading-none ${
            publicTone ? "border-[#111016]/15 bg-[#f1ece2]" : "border-[var(--app-border)] bg-[var(--app-surface-muted)]"
          }`}>
            <span className={`text-sm font-extrabold tracking-[-0.03em] ${publicTone ? "text-[#111016]" : "text-[var(--app-text)]"}`}>{date.day}</span>
            <span className={`mt-1 text-[8px] font-extrabold tracking-[0.12em] ${publicTone ? "text-[#6c6570]" : "text-[var(--app-text-muted)]"}`}>{date.month}</span>
          </div>
          <div className="min-w-0 flex-1">
            <p className={`text-[10px] font-extrabold uppercase tracking-[0.12em] ${publicTone ? "text-[#c2186f]" : "text-[var(--app-brand-text)]"}`}>{date.weekday} · {date.time} WAT</p>
            <p className={`mt-1 truncate text-[11px] font-semibold ${publicTone ? "text-[#6c6570]" : "text-[var(--app-text-muted)]"}`}>{program.audience ?? "NIFES FUTMinna"}</p>
          </div>
        </div>
        <div>
          <h3 className={`font-display text-base font-extrabold leading-tight tracking-[-0.025em] ${publicTone ? "text-[#111016]" : "text-[var(--app-text)]"}`}>
            <Link href={href} className={`hover:underline ${publicTone ? "after:absolute after:inset-0 after:content-['']" : ""}`}>{program.title}</Link>
          </h3>
          <div className={`mt-2 space-y-1 text-[11px] ${publicTone ? "text-[#5c5661]" : "text-[var(--app-text-secondary)]"}`}>
            <p className="flex items-center gap-1.5">
              <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5 shrink-0"><path d="M12 21s7-5.2 7-11a7 7 0 1 0-14 0c0 5.8 7 11 7 11Z" /><circle cx="12" cy="10" r="2.5" /></svg>
              <span className="truncate">{program.venue ?? "Venue to be announced"}</span>
            </p>
            {program.scope ? <p className="flex items-center gap-1.5 uppercase tracking-[0.08em]"><svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-3.5 w-3.5 shrink-0"><path d="M4 20h16M6 20V8l6-4 6 4v12M10 20v-5h4v5" /></svg>{program.scope.toLowerCase()}</p> : null}
          </div>
          {program.description ? (
            <p className={`mt-1.5 line-clamp-2 text-[11px] leading-4 ${publicTone ? "text-[#5c5661]" : "text-[var(--app-text-muted)]"}`}>{program.description}</p>
          ) : null}
        </div>
        {footer}
        <div className={`mt-auto flex items-center justify-between gap-3 border-t pt-2.5 ${publicTone ? "border-[#111016]/10" : "border-[var(--app-border)]"}`}>
          <span className={`text-[10px] font-bold uppercase tracking-[0.1em] ${publicTone ? "text-[#8b8490]" : "text-[var(--app-text-subtle)]"}`}>{date.year}</span>
          <Link href={href} className={`inline-flex items-center gap-1.5 text-[11px] font-bold ${publicTone ? "relative z-10 text-[#c2186f] hover:text-[#111016]" : "text-[var(--app-link)] hover:underline"}`}>
            {actionLabel} <span aria-hidden>→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}

export function programImageId(files: { id: string; mimeType: string }[] | undefined): string | null {
  return files?.find((file) => file.mimeType.startsWith("image/"))?.id ?? null;
}
