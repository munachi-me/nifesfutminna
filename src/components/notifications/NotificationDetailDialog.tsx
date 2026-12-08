"use client";

import { useEffect, useId, useRef } from "react";
import { Icon } from "@/components/dashboard/Icon";

export interface NotificationDetail {
  id: string;
  title: string;
  body: string;
  category: string;
  link: string | null;
  createdAt: string;
  readAt?: string | null;
  recipient?: string | null;
}

export function formatNotificationDate(value: string): string {
  return new Date(value).toLocaleString("en-NG", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Lagos",
  });
}

export function NotificationDetailDialog({
  notification,
  onClose,
}: {
  notification: NotificationDetail | null;
  onClose: () => void;
}) {
  const titleId = useId();
  const bodyId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!notification) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [notification, onClose]);

  if (!notification) return null;

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-3 backdrop-blur-[2px] sm:p-6"
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={bodyId}
        className="flex max-h-[90vh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[var(--app-border)] bg-[var(--app-surface)] shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3 border-b border-[var(--app-border)] px-5 py-4">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--app-brand-text)]">{notification.category}</p>
            <h2 id={titleId} className="mt-1 text-lg font-bold leading-6 text-[var(--app-text)]">{notification.title}</h2>
            <p className="mt-1 text-[11px] text-[var(--app-text-subtle)]">
              {formatNotificationDate(notification.createdAt)} WAT
              {notification.recipient ? ` · ${notification.recipient}` : ""}
            </p>
          </div>
          <button ref={closeRef} type="button" onClick={onClose} className="app-icon-button shrink-0" aria-label="Close notification">
            <Icon name="close" className="h-4 w-4" />
          </button>
        </div>
        <div id={bodyId} className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-[var(--app-text-secondary)]">{notification.body}</p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--app-border)] px-5 py-3">
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">
            {notification.readAt ? "Read" : "Unread"}
          </span>
          <div className="flex flex-wrap gap-2">
            {notification.link ? (
              <a href={notification.link} onClick={onClose} className="btn-secondary px-3 py-1.5 text-xs">
                Open related page
              </a>
            ) : null}
            <button type="button" onClick={onClose} className="btn-primary px-3 py-1.5 text-xs">Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}
