import type { ReactNode } from "react";

/** Compact row for a single irreversible action. The trigger owns its confirmation. */
export function DestructiveAction({
  title,
  description,
  children,
}: {
  title: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2.5">
      <div className="min-w-0">
        <p className="text-sm font-semibold text-[var(--app-text)]">{title}</p>
        {description ? <p className="mt-0.5 text-xs leading-5 text-[var(--app-text-muted)]">{description}</p> : null}
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}
