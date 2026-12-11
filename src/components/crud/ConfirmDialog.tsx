"use client";

import type { ReactNode } from "react";
import { AppDialog, type DialogSize } from "./AppDialog";

export type ConfirmTone = "primary" | "warning" | "danger";

function toneClass(tone: ConfirmTone): string {
  if (tone === "danger") return "btn-danger";
  if (tone === "warning") {
    return "inline-flex items-center justify-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-sm font-semibold text-amber-800 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50";
  }
  return "btn-primary";
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "Confirm",
  cancelLabel = "Cancel",
  tone = "primary",
  loading = false,
  error,
  children,
  size = "sm",
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: ConfirmTone;
  loading?: boolean;
  error?: string | null;
  children?: ReactNode;
  size?: DialogSize;
}) {
  return (
    <AppDialog
      open={open}
      onClose={onClose}
      title={title}
      size={size}
      busy={loading}
      closeOnBackdrop={!loading}
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </button>
          <button type="button" className={toneClass(tone)} onClick={onConfirm} disabled={loading} aria-busy={loading || undefined}>
            {loading ? (
              <span className="h-3.5 w-3.5 shrink-0 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />
            ) : null}
            {loading ? "Working…" : confirmLabel}
          </button>
        </>
      }
    >
      <div className="space-y-3 text-sm leading-6 text-[var(--app-text-secondary)]">
        <div className="break-words">{description}</div>
        {children}
        {error ? (
          <p role="alert" className="rounded-lg border border-[var(--app-danger-border)] bg-[var(--app-danger-soft)] px-3 py-2 text-xs leading-5 text-[var(--app-danger-text)]">
            {error}
          </p>
        ) : null}
      </div>
    </AppDialog>
  );
}
