"use client";

import { useEffect, useRef, useState } from "react";

export function ConfirmSubmit({
  label,
  confirmLabel = "Confirm",
  title = "Confirm this action",
  description,
  variant = "danger",
  className,
}: {
  label: string;
  confirmLabel?: string;
  title?: string;
  description: string;
  variant?: "danger" | "warning" | "neutral";
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function confirm() {
    setOpen(false);
    triggerRef.current?.form?.requestSubmit();
  }

  const buttonClass =
    variant === "danger"
      ? "rounded-lg bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700"
      : variant === "warning"
        ? "rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
        : "rounded-lg border border-[var(--app-border-strong)] px-3 py-1.5 text-xs font-semibold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={className ?? buttonClass}
        onClick={() => setOpen(true)}
      >
        {label}
      </button>
      {open ? (
        <div className="fixed inset-0 z-[80] grid place-items-center bg-black/50 p-4" role="presentation">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="confirm-title"
            aria-describedby="confirm-description"
            className="w-full max-w-md rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-2xl"
          >
            <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--app-accent-text)]">Please confirm</p>
            <h2 id="confirm-title" className="mt-1 text-lg font-bold text-[var(--app-text)]">{title}</h2>
            <p id="confirm-description" className="mt-2 text-sm leading-6 text-[var(--app-text-muted)]">{description}</p>
            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                className="btn-secondary"
                onClick={() => {
                  setOpen(false);
                  triggerRef.current?.focus();
                }}
              >
                Cancel
              </button>
              <button ref={confirmRef} type="button" className={buttonClass} onClick={confirm}>
                {confirmLabel}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
