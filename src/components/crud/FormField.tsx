import type { ReactNode } from "react";

export function FormField({
  label,
  htmlFor,
  hint,
  error,
  required = false,
  className = "",
  children,
}: {
  label?: ReactNode;
  htmlFor?: string;
  hint?: string;
  error?: string;
  required?: boolean;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      {label ? (
        <label htmlFor={htmlFor} className="field-label">
          {label}
          {required ? (
            <span className="ml-0.5 text-[var(--app-danger-text)]" aria-hidden>
              *
            </span>
          ) : null}
        </label>
      ) : null}
      {children}
      {error ? (
        <p role="alert" className="mt-1 text-[11px] leading-4 text-[var(--app-danger-text)]">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1 text-[11px] leading-4 text-[var(--app-text-muted)]">{hint}</p>
      ) : null}
    </div>
  );
}

export function FormGrid({
  children,
  cols = 2,
  className = "",
}: {
  children: ReactNode;
  cols?: 1 | 2 | 3;
  className?: string;
}) {
  const colsClass = cols === 1 ? "grid-cols-1" : cols === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2";
  return <div className={`grid gap-3 ${colsClass} ${className}`}>{children}</div>;
}

export function FormErrorSummary({ error }: { error?: string | null }) {
  if (!error) return null;
  return (
    <p role="alert" className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-soft)] px-3 py-2 text-xs leading-5 text-[var(--app-danger-text)]">
      {error}
    </p>
  );
}
