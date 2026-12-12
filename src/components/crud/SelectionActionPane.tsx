"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Icon, type IconName } from "@/components/dashboard/Icon";

export type SelectionAction = {
  key: string;
  label: string;
  icon?: IconName;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
  title?: string;
};

function themeClassesFor(element: Element | null): string {
  const theme = element?.closest(".app-theme") ?? document.querySelector(".app-theme");
  if (!theme) return "app-theme";
  const classes = Array.from(theme.classList).filter(
    (name) => name === "app-theme" || name.startsWith("app-theme--"),
  );
  return classes.join(" ") || "app-theme";
}

export function SelectionActionPane({
  count,
  actions,
  onClear,
  busy = false,
  label = "selected",
}: {
  count: number;
  actions: SelectionAction[];
  onClear: () => void;
  busy?: boolean;
  label?: string;
}) {
  const [mounted, setMounted] = useState(false);
  const [visible, setVisible] = useState(count > 0);
  const [leaving, setLeaving] = useState(false);
  const [themeClass, setThemeClass] = useState(() =>
    typeof document === "undefined" ? "app-theme" : themeClassesFor(document.activeElement),
  );
  const lastContent = useRef({ count, actions });

  useEffect(() => setMounted(true), []);

  if (count > 0) lastContent.current = { count, actions };

  useEffect(() => {
    if (count > 0) setThemeClass(themeClassesFor(document.activeElement));
  }, [count]);

  useEffect(() => {
    if (count > 0) {
      setVisible(true);
      setLeaving(false);
      return;
    }
    if (!visible) return;
    setLeaving(true);
    const timer = window.setTimeout(() => {
      setVisible(false);
      setLeaving(false);
    }, 160);
    return () => window.clearTimeout(timer);
  }, [count, visible]);

  if (!mounted || !visible) return null;

  const content = count > 0 ? { count, actions } : lastContent.current;

  return createPortal(
    <div className={`${themeClass} app-selection-pane-wrap pointer-events-none fixed inset-x-0 bottom-0 z-[90] flex justify-center px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:pb-5`}>
      <div
        role="toolbar"
        aria-label={`${content.count} ${label} actions`}
        aria-hidden={leaving}
        data-selection-pane
        className={`app-selection-pane pointer-events-auto flex max-h-[min(60vh,calc(100dvh-1.5rem))] max-w-[min(96vw,920px)] flex-nowrap items-center gap-1 overflow-x-auto rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] p-1.5 shadow-[0_18px_60px_-18px_rgba(0,0,0,0.45),0_2px_8px_rgba(0,0,0,0.08)] backdrop-blur-xl ${
          leaving ? "app-selection-pane--leaving" : "app-selection-pane--entering"
        }`}
      >
        <div className="flex shrink-0 items-center gap-2 py-1 pl-2 pr-1">
          <span className="flex h-6 min-w-6 items-center justify-center rounded-md bg-[var(--app-brand-soft)] px-1.5 text-[11px] font-semibold tabular-nums text-[var(--app-brand-text)]">
            {content.count}
          </span>
          <span className="text-[11.5px] font-medium text-[var(--app-text)]">{label}</span>
          <button
            type="button"
            onClick={onClear}
            disabled={busy}
            aria-label="Clear selection"
            title="Clear selection"
            className="ml-0.5 inline-flex h-6 w-6 items-center justify-center rounded-md text-[var(--app-text-subtle)] transition-colors hover:bg-[var(--app-surface-muted)] hover:text-[var(--app-text)] disabled:pointer-events-none disabled:opacity-40"
          >
            <Icon name="close" className="h-3.5 w-3.5" />
          </button>
        </div>

        {content.actions.length > 0 ? (
          <span className="mx-0.5 hidden h-5 w-px bg-[var(--app-border)] sm:block" aria-hidden />
        ) : null}

        {content.actions.map((action) => (
          <button
            key={action.key}
            type="button"
            onClick={action.onSelect}
            disabled={busy || action.disabled}
            title={action.title ?? action.label}
            aria-label={action.label}
            className={`inline-flex h-8 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 text-[11.5px] font-medium transition-colors disabled:pointer-events-none disabled:opacity-40 ${
              action.destructive
                ? "text-[var(--app-danger-text)] hover:bg-[var(--app-danger-soft)]"
                : "text-[var(--app-text)] hover:bg-[var(--app-surface-muted)]"
            }`}
          >
            {action.icon ? <Icon name={action.icon} className="h-3.5 w-3.5 shrink-0 opacity-75" /> : null}
            {action.label}
          </button>
        ))}

        {busy ? (
          <span className="inline-flex h-8 items-center gap-1.5 px-2 text-[11px] text-[var(--app-text-muted)]" aria-live="polite">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-current/30 border-t-current" aria-hidden />
            Working…
          </span>
        ) : null}
      </div>
    </div>,
    document.body,
  );
}
