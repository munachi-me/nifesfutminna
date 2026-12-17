"use client";

import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { Icon, type IconName } from "@/components/dashboard/Icon";
import { PendingButton } from "@/components/PendingButton";
import { AppDialog, type DialogSize } from "./AppDialog";

function FormPendingBridge({ onChange }: { onChange: (pending: boolean) => void }) {
  const { pending } = useFormStatus();
  useEffect(() => onChange(pending), [pending, onChange]);
  return null;
}

const TRIGGER_VARIANTS = {
  primary: "btn-primary",
  secondary: "btn-secondary",
  danger: "btn-danger",
  ghost: "btn-ghost",
  plain: "",
} as const;

export function EntityFormDialog({
  open: controlledOpen,
  onOpenChange,
  triggerLabel,
  triggerIcon,
  triggerVariant = "primary",
  triggerClassName = "",
  hideTrigger = false,
  title,
  description,
  action,
  children,
  submitLabel,
  pendingLabel = "Saving…",
  cancelLabel = "Cancel",
  size = "lg",
  encType,
  formId,
}: {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  triggerLabel?: string;
  triggerIcon?: IconName;
  triggerVariant?: keyof typeof TRIGGER_VARIANTS;
  triggerClassName?: string;
  hideTrigger?: boolean;
  title: string;
  description?: string;
  action: (formData: FormData) => void | Promise<void>;
  children: ReactNode;
  submitLabel: string;
  pendingLabel?: string;
  cancelLabel?: string;
  size?: DialogSize;
  encType?: "application/x-www-form-urlencoded" | "multipart/form-data" | "text/plain";
  formId?: string;
}) {
  const generatedId = useId();
  const id = formId ?? `entity-form-${generatedId}`;
  const [internalOpen, setInternalOpen] = useState(false);
  const [pending, setPending] = useState(false);
  const sawPending = useRef(false);
  const isOpen = controlledOpen ?? internalOpen;

  const setOpen = useCallback((next: boolean) => {
    if (controlledOpen === undefined) setInternalOpen(next);
    onOpenChange?.(next);
  }, [controlledOpen, onOpenChange]);

  useEffect(() => {
    if (!isOpen) setPending(false);
  }, [isOpen]);

  useEffect(() => {
    if (pending) {
      sawPending.current = true;
      return;
    }
    if (sawPending.current) {
      sawPending.current = false;
      setOpen(false);
    }
  }, [pending, setOpen]);

  const triggerClass = [TRIGGER_VARIANTS[triggerVariant], triggerClassName].filter(Boolean).join(" ");

  return (
    <>
      {!hideTrigger && triggerLabel ? (
        <button type="button" className={triggerClass} onClick={() => setOpen(true)}>
          {triggerIcon ? <Icon name={triggerIcon} className="h-4 w-4 shrink-0" /> : null}
          <span className="min-w-0">{triggerLabel}</span>
        </button>
      ) : null}

      <AppDialog
        open={isOpen}
        onClose={() => setOpen(false)}
        title={title}
        description={description}
        size={size}
        busy={pending}
        closeOnBackdrop={!pending}
        form={{ id, action, encType }}
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setOpen(false)} disabled={pending}>
              {cancelLabel}
            </button>
            <PendingButton label={submitLabel} pendingLabel={pendingLabel} className="btn-primary" />
          </>
        }
      >
        <FormPendingBridge onChange={setPending} />
        <div className="space-y-3">{children}</div>
      </AppDialog>
    </>
  );
}
