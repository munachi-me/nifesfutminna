"use client";

import { createPortal } from "react-dom";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { Icon } from "@/components/dashboard/Icon";

export type DialogSize = "sm" | "md" | "lg" | "xl" | "2xl";
export type DialogVariant = "modal" | "drawer";

const SIZE_CLASSES: Record<DialogSize, string> = {
  sm: "sm:max-w-md",
  md: "sm:max-w-lg",
  lg: "sm:max-w-2xl",
  xl: "sm:max-w-4xl",
  "2xl": "sm:max-w-5xl",
};

const DRAWER_SIZE_CLASSES: Record<DialogSize, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-2xl",
  xl: "max-w-4xl",
  "2xl": "max-w-5xl",
};

const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not([disabled])",
  "textarea:not([disabled])",
  "input:not([disabled])",
  "select:not([disabled])",
  "[tabindex]:not([tabindex='-1'])",
].join(",");

function focusableElements(root: HTMLElement | null): HTMLElement[] {
  if (!root) return [];
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) => element.getClientRects().length > 0 && element.getAttribute("aria-hidden") !== "true",
  );
}

function themeClassesFor(element: Element | null): string {
  const theme = element?.closest(".app-theme") ?? document.querySelector(".app-theme");
  if (!theme) return "app-theme";
  const classes = Array.from(theme.classList).filter(
    (name) => name === "app-theme" || name.startsWith("app-theme--"),
  );
  return classes.join(" ") || "app-theme";
}

export function AppDialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
  variant = "modal",
  busy = false,
  closeOnBackdrop = true,
  showClose = true,
  headerExtra,
  form,
  bodyClassName = "",
  footerClassName = "",
  panelClassName = "",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  size?: DialogSize;
  variant?: DialogVariant;
  busy?: boolean;
  closeOnBackdrop?: boolean;
  showClose?: boolean;
  headerExtra?: ReactNode;
  form?: {
    id: string;
    action: (formData: FormData) => void | Promise<void>;
    encType?: "application/x-www-form-urlencoded" | "multipart/form-data" | "text/plain";
  };
  bodyClassName?: string;
  footerClassName?: string;
  panelClassName?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [themeClass, setThemeClass] = useState(() =>
    typeof document === "undefined" ? "app-theme" : themeClassesFor(document.activeElement),
  );
  const panelRef = useRef<HTMLDivElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);
  const busyRef = useRef(busy);
  const titleId = useId();
  const descriptionId = useId();

  onCloseRef.current = onClose;
  busyRef.current = busy;

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    if (!open || !mounted) return;
    const active = document.activeElement as HTMLElement | null;
    restoreFocusRef.current = active;
    setThemeClass(themeClassesFor(active));

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const panel = panelRef.current;
    const focusFrame = window.requestAnimationFrame(() => {
      const items = focusableElements(panel);
      const firstField = items.find((element) => element.matches("input, select, textarea"));
      (firstField ?? items[0] ?? panel)?.focus();
    });

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (!busyRef.current) {
          event.preventDefault();
          onCloseRef.current();
        }
        return;
      }
      if (event.key !== "Tab") return;

      const items = focusableElements(panel);
      if (items.length === 0) {
        event.preventDefault();
        panel?.focus();
        return;
      }
      const first = items[0]!;
      const last = items[items.length - 1]!;
      const activeElement = document.activeElement;
      const inside = panel?.contains(activeElement);
      if (event.shiftKey && (!inside || activeElement === first)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (!inside || activeElement === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(focusFrame);
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown, true);
      restoreFocusRef.current?.focus?.();
    };
  }, [open, mounted]);

  if (!mounted || !open) return null;

  const close = () => {
    if (!busyRef.current) onCloseRef.current();
  };

  const overlayClass =
    variant === "drawer"
      ? "fixed inset-0 z-[100] flex justify-end"
      : "fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4";
  const panelClass =
    variant === "drawer"
      ? `relative z-10 flex h-[100dvh] w-full flex-col overflow-hidden border-l border-[var(--app-border)] bg-[var(--app-surface)] shadow-2xl ${DRAWER_SIZE_CLASSES[size]}`
      : `relative z-10 flex max-h-[calc(100dvh-0.5rem)] w-full flex-col overflow-hidden rounded-t-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-2xl sm:max-h-[min(92dvh,calc(100dvh-2rem))] sm:rounded-2xl ${SIZE_CLASSES[size]}`;

  return createPortal(
    <div className={themeClass}>
      <div className={overlayClass} role="presentation" data-app-dialog={variant}>
        <button
          type="button"
          tabIndex={-1}
          aria-hidden="true"
          className="absolute inset-0 bg-black/50 backdrop-blur-[2px]"
          onClick={() => {
            if (closeOnBackdrop) close();
          }}
        />
        <div
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={titleId}
          aria-describedby={description ? descriptionId : undefined}
          tabIndex={-1}
          data-variant={variant}
          data-busy={busy ? "true" : undefined}
          className={`app-dialog-panel ${panelClass} ${panelClassName}`}
        >
          <header className="app-dialog-header flex shrink-0 items-start justify-between gap-3 border-b border-[var(--app-border)] px-4 py-3 sm:px-5">
            <div className="min-w-0">
              <div className="flex min-w-0 flex-wrap items-center gap-2">
                <h2 id={titleId} className="min-w-0 break-words text-sm font-semibold tracking-tight text-[var(--app-text)] sm:text-base">
                  {title}
                </h2>
                {headerExtra}
              </div>
              {description ? (
                <p id={descriptionId} className="mt-0.5 break-words text-[11px] leading-5 text-[var(--app-text-muted)] sm:text-xs">
                  {description}
                </p>
              ) : null}
            </div>
            {showClose ? (
              <button
                type="button"
                className="app-icon-button -mr-1 -mt-1 shrink-0"
                aria-label="Close dialog"
                title="Close dialog"
                onClick={close}
                disabled={busy}
              >
                <Icon name="close" className="h-4 w-4" />
              </button>
            ) : null}
          </header>

          {form ? (
            <form id={form.id} action={form.action} encType={form.encType} className="flex min-h-0 flex-1 flex-col">
              <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 ${bodyClassName}`}>{children}</div>
              {footer ? (
                <footer className={`app-dialog-footer flex shrink-0 flex-wrap justify-end gap-2 border-t border-[var(--app-border)] bg-[var(--app-surface-muted)]/60 px-4 py-3 sm:px-5 ${footerClassName}`}>
                  {footer}
                </footer>
              ) : null}
            </form>
          ) : (
            <>
              <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5 ${bodyClassName}`}>{children}</div>
              {footer ? (
                <footer className={`app-dialog-footer flex shrink-0 flex-wrap justify-end gap-2 border-t border-[var(--app-border)] bg-[var(--app-surface-muted)]/60 px-4 py-3 sm:px-5 ${footerClassName}`}>
                  {footer}
                </footer>
              ) : null}
            </>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
