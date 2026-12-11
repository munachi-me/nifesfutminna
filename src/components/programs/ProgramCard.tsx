import Link from "next/link";
import type { ReactNode } from "react";
import { ProgramImage } from "@/components/media/ProgramImage";
import { Icon } from "@/components/dashboard/Icon";

export interface ProgramCardData {
  id: string;
  title: string;
  startsAt: Date;
  venue: string | null;
  audience: string;
  campus?: string | null;
  scope: string;
  status: string;
  imageId: string | null;
  imageName?: string | null;
  description: string | null;
}

function dateParts(date: Date) {
  return {
    weekday: date.toLocaleDateString("en-NG", { weekday: "short", timeZone: "Africa/Lagos" }),
    day: date.toLocaleDateString("en-NG", { day: "2-digit", timeZone: "Africa/Lagos" }),
    month: date.toLocaleDateString("en-NG", { month: "short", timeZone: "Africa/Lagos" }),
    time: date.toLocaleTimeString("en-NG", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" }),
  };
}

export function programImageId(files: Array<{ id: string; mimeType: string }>): string | null {
  return files.find((file) => file.mimeType.startsWith("image/"))?.id ?? null;
}

export function ProgramCard({
  program,
  href,
  actionLabel = "View program",
  footer,
  imageFit = "cover",
  className = "",
}: {
  program: ProgramCardData;
  href: string;
  actionLabel?: string;
  footer?: ReactNode;
  imageFit?: "cover" | "contain";
  className?: string;
}) {
  const date = dateParts(program.startsAt);
  const imageLabel = program.imageId ? `Open image ${program.imageName ?? program.title}` : `Open ${program.title}`;

  return (
    <article
      className={`group relative flex h-full min-w-0 flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-[0_1px_2px_rgba(17,16,22,0.04)] transition duration-200 hover:-translate-y-0.5 hover:border-[var(--app-border-strong)] hover:shadow-[0_18px_40px_-28px_rgba(17,16,22,0.35)] ${className}`}
    >
      <Link
        href={href}
        aria-label={`Open ${program.title}`}
        className="absolute inset-0 z-10 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]"
      />

      <div className="relative aspect-[16/10] overflow-hidden bg-[var(--app-surface-muted)]">
        <Link
          href={href}
          aria-label={imageLabel}
          className="absolute inset-0 z-20 block focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--app-brand-solid)]"
        >
          <ProgramImage
            title={program.title}
            src={program.imageId ? `/api/files/${program.imageId}` : null}
            fit={imageFit}
            sizes="(min-width: 1280px) 380px, (min-width: 768px) 50vw, 100vw"
          />
        </Link>
        <div className="pointer-events-none absolute inset-x-0 top-0 z-30 flex items-start justify-between gap-2 p-3">
          <span className="rounded-full border border-white/20 bg-[#111016]/80 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[0.12em] text-white backdrop-blur-sm">
            {program.scope.toLowerCase()}
          </span>
          <span className="rounded-full bg-white/95 px-2 py-1 shadow-sm backdrop-blur-sm">
            <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-[#111016]">{program.status.toLowerCase()}</span>
          </span>
        </div>
      </div>

      <div className="pointer-events-none relative z-20 flex flex-1 flex-col p-4">
        <div className="flex items-start gap-3">
          <div className="flex w-12 shrink-0 flex-col items-center rounded-xl border border-[var(--app-border)] bg-[var(--app-surface-muted)] py-2 text-center">
            <span className="text-[9px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">{date.weekday}</span>
            <span className="text-xl font-semibold leading-none text-[var(--app-text)]">{date.day}</span>
            <span className="text-[9px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">{date.month}</span>
          </div>
          <div className="min-w-0">
            <p className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--app-brand-text)]">
              {program.audience}
              {program.campus ? ` · ${program.campus}` : ""}
            </p>
            <h3 className="mt-1 line-clamp-2 text-sm font-semibold leading-5 text-[var(--app-text)] sm:text-base">{program.title}</h3>
            <p className="mt-1 text-[11px] font-medium text-[var(--app-text-muted)]">{date.time} WAT</p>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--app-text-muted)]">
          <span className="inline-flex min-w-0 items-center gap-1">
            <Icon name="pin" className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{program.venue ?? "Venue to be announced"}</span>
          </span>
          {program.campus ? <span className="truncate">{program.campus}</span> : null}
        </div>

        {program.description ? (
          <p className="mt-3 line-clamp-2 text-xs leading-5 text-[var(--app-text-muted)]">{program.description}</p>
        ) : null}

        <div className="mt-auto pt-4">
          {footer ? <div className="pointer-events-auto mb-3 border-t border-[var(--app-border)] pt-3">{footer}</div> : null}
          <div className="flex items-center justify-between gap-2 border-t border-[var(--app-border)] pt-3">
            <Link
              href={href}
              className="pointer-events-auto inline-flex items-center gap-1 text-xs font-semibold text-[var(--app-link)] hover:underline"
            >
              {actionLabel}
              <Icon name="arrowRight" className="h-3.5 w-3.5" />
            </Link>
            <span className="text-[10px] font-medium uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
              {program.scope.toLowerCase()}
            </span>
          </div>
        </div>
      </div>
    </article>
  );
}
