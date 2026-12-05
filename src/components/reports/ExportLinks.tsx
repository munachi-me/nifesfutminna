import type { ExportType } from "@/modules/reports";

const FORMATS = [
  { format: "csv", label: "CSV" },
  { format: "xlsx", label: "Excel" },
  { format: "pdf", label: "PDF" },
] as const;

export function ExportLinks({
  type,
  params = {},
  label = "Export",
}: {
  type: ExportType;
  params?: Record<string, string | undefined | null>;
  label?: string;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5" aria-label={`${label} options`}>
      <span className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">{label}</span>
      {FORMATS.map(({ format, label: formatLabel }) => {
        const query = new URLSearchParams({ format });
        Object.entries(params).forEach(([key, value]) => {
          if (value) query.set(key, value);
        });
        return (
          <a
            key={format}
            href={`/api/exports/${type}?${query.toString()}`}
            className="rounded-lg border border-[var(--app-border)] px-2 py-1 text-[11px] font-semibold text-[var(--app-text-secondary)] transition hover:border-[var(--app-brand-solid)]/40 hover:bg-[var(--app-brand-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]"
            title={`Download ${type.replaceAll("-", " ")} as ${formatLabel}`}
          >
            {formatLabel}
          </a>
        );
      })}
    </div>
  );
}
