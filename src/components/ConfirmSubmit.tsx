"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "@/components/dashboard/Icon";
import { ConfirmDialog } from "@/components/crud/ConfirmDialog";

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
  description: ReactNode;
  variant?: "danger" | "warning" | "neutral";
  className?: string;
  icon?: IconName;
}) {
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const { pending } = useFormStatus();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const sawPending = useRef(false);

  useEffect(() => {
    if (pending) {
      sawPending.current = true;
      return;
    }
    if (sawPending.current) {
      sawPending.current = false;
      setSubmitting(false);
      setOpen(false);
    }
  }, [pending]);

  function confirm() {
    if (submitting || pending) return;
    const form = triggerRef.current?.form;
    if (!form) return;
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    setSubmitting(true);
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
        onClick={() => setOpen(true)}
        disabled={pending || submitting}
        data-crud-dialog-trigger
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
      <ConfirmDialog
        open={open}
        onClose={() => {
          if (!pending && !submitting) setOpen(false);
        }}
        onConfirm={confirm}
        title={title}
        description={description}
        confirmLabel={confirmLabel}
        tone={variant === "danger" ? "danger" : variant === "warning" ? "warning" : "primary"}
        loading={pending || submitting}
      />
    </>
  );
}
