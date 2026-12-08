"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "@/components/dashboard/Icon";

export function ConfirmSubmit({
  label,
  confirmLabel = "Confirm",
  pendingLabel = "Working…",
  title = "Confirm this action",
  description,
  variant = "danger",
  className,
  icon,
}: {
  label: string;
  confirmLabel?: string;
  pendingLabel?: string;
  title?: string;
  description: string;
  variant?: "danger" | "warning" | "neutral";
  className?: string;
  icon?: IconName;
}) {
  const [open, setOpen] = useState(false);
  const [themeClass, setThemeClass] = useState("app-theme");
  const { pending } = useFormStatus();
  const titleId = useId();
  const descriptionId = useId();
  const confirmRef = useRef<HTMLButtonElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  function openDialog() {
    const theme = triggerRef.current?.closest(".app-theme");
    setThemeClass(
      theme
        ? Array.from(theme.classList).filter((name) => name === "app-theme" || name.startsWith("app-theme--")).join(" ")
        : "app-theme",
    );
    setOpen(true);
  }

  useEffect(() => {
    if (!open) return;
    confirmRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !pending) {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, pending]);

  function confirm() {
    const form = triggerRef.current?.form;
    if (!form) return;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    setOpen(false);
    form.requestSubmit();
  }

  const buttonClass =
    variant === "danger"
      ? "btn-danger px-3 py-1.5 text-xs"
      : variant === "warning"
        ? "rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
        : "btn-secondary px-3 py-1.5 text-xs";

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        className={`inline-flex items-center ${className ?? buttonClass}`}
        onClick={openDialog}
        disabled={pending}
        aria-busy={pending || undefined}
        data-pending={pending ? "true" : undefined}
      >
        {pending ? (
          <>
            <span
              className="mr-1.5 inline-block h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current align-[-2px]"
              aria-hidden
            />
            {pendingLabel}
          </>
        ) : (
          <>
            {icon ? <Icon name={icon} className="mr-1.5 h-4 w-4 shrink-0" /> : null}
            {label}
          </>
        )}
      </button>
      {open && typeof document !== "undefined"
        ? createPortal(
            <div className={themeClass}>
              <div className="fixed inset-0 z-[90] grid place-items-center bg-black/50 p-4" role="presentation">
                <div
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby={titleId}
                  aria-describedby={descriptionId}
                  className="max-h-[calc(100dvh-2rem)] w-full min-w-0 max-w-md overflow-y-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-5 shadow-2xl"
                >
                  <p className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-[var(--app-accent-text)]">Please confirm</p>
                  <h2 id={titleId} className="mt-1 break-words text-lg font-bold text-[var(--app-text)]">{title}</h2>
                  <p id={descriptionId} className="mt-2 break-words text-sm leading-6 text-[var(--app-text-muted)]">{description}</p>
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
            </div>,
            document.body,
          )
        : null}
    </>
  );
}
