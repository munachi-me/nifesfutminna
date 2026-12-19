import Link from "next/link";
import { Icon } from "@/components/dashboard/Icon";

export function BirthdayGreeting({
  name,
  year,
  flyerHref,
  downloadHref,
}: {
  name: string;
  year: number;
  flyerHref?: string;
  downloadHref?: string;
}) {
  return (
    <section
      role="status"
      aria-label="Birthday greeting"
      data-birthday-banner
      className="relative overflow-hidden rounded-2xl border border-[var(--app-brand-border)] bg-[var(--app-brand-soft)] px-4 py-4 sm:px-5"
    >
      <div className="absolute -right-8 -top-10 h-32 w-32 rounded-full border-[18px] border-white/30" aria-hidden />
      <div className="relative flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[var(--app-brand-text)]">Happy birthday · {year}</p>
          <h2 className="mt-1 font-display text-lg font-extrabold tracking-[-0.02em] text-[var(--app-text)] sm:text-xl">
            Happy Birthday, {name}!
          </h2>
          <p className="mt-1 max-w-2xl text-xs leading-5 text-[var(--app-text-secondary)]">
            The NIFES FUTMinna family celebrates you today. May this new year be filled with grace, strength and joy.
          </p>
        </div>
        {flyerHref || downloadHref ? (
          <div className="flex shrink-0 flex-wrap gap-2">
            {flyerHref ? (
              <Link href={flyerHref} className="btn-secondary px-3 py-1.5 text-xs">
                <Icon name="image" className="mr-1.5 h-3.5 w-3.5" /> View flyer
              </Link>
            ) : null}
            {downloadHref ? (
              <a href={downloadHref} download className="btn-primary px-3 py-1.5 text-xs">
                <Icon name="download" className="mr-1.5 h-3.5 w-3.5" /> Download
              </a>
            ) : null}
          </div>
        ) : null}
      </div>
    </section>
  );
}
