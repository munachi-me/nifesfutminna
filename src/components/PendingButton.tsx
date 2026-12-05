"use client";

import { useFormStatus } from "react-dom";

export function PendingButton({
  label,
  pendingLabel,
  variant = "primary",
  className,
}: {
  label: string;
  pendingLabel?: string;
  variant?: "primary" | "secondary" | "danger";
  className?: string;
}) {
  const { pending } = useFormStatus();
  const styles =
    variant === "primary"
      ? "btn-primary"
      : variant === "danger"
        ? "rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
        : "btn-secondary";

  return (
    <button type="submit" disabled={pending} className={className ?? styles}>
      {pending ? (
        <span className="mr-2 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current align-[-2px]" aria-hidden />
      ) : null}
      {pending ? pendingLabel ?? "Saving…" : label}
    </button>
  );
}
