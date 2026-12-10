"use client";

import { useState } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { NotificationDetailDialog, type NotificationDetail } from "./NotificationDetailDialog";

export interface NotificationHistoryItem extends NotificationDetail {
  recipient: string;
  createdLabel: string;
  readLabel: string;
  scopeLabel?: string;
}

export function NotificationHistoryTable({ notifications }: { notifications: NotificationHistoryItem[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = notifications.find((item) => item.id === activeId) ?? null;

  return (
    <>
      <div
        data-notification-history-scroll
        tabIndex={0}
        aria-label="Notification history. Scroll horizontally to see more columns."
        className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain [contain:layout] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]"
      >
        <table className="w-full min-w-[900px] table-fixed text-sm">
          <colgroup>
            <col className="w-[18%]" />
            <col className="w-[42%]" />
            <col className="w-[10%]" />
            <col className="w-[15%]" />
            <col className="w-[15%]" />
          </colgroup>
          <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
            <tr><th className="px-3 py-2.5">Member</th><th className="px-3 py-2.5">Notification</th><th className="px-3 py-2.5">Category</th><th className="px-3 py-2.5">Created</th><th className="px-3 py-2.5">Read</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--app-border)]">
            {notifications.map((notification) => (
              <tr
                key={notification.id}
                onClick={(event) => {
                  if ((event.target as Element).closest("button, a, input, select, textarea, label, summary")) return;
                  setActiveId(notification.id);
                }}
                className={`cursor-pointer transition-colors hover:bg-[var(--app-surface-muted)] ${notification.readAt ? "" : "bg-[var(--app-brand-soft)]/35"}`}
              >
                <td className="truncate px-3 py-2.5 text-[var(--app-text-secondary)]" title={notification.recipient}>{notification.recipient}</td>
                <td className="px-3 py-2.5">
                  <button
                    type="button"
                    onClick={() => setActiveId(notification.id)}
                    aria-label={notification.title}
                    data-notification-row
                    data-unread={notification.readAt ? "false" : "true"}
                    className="group flex w-full min-w-0 cursor-pointer items-center gap-2 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]"
                  >
                    <span className={`max-w-[45%] shrink-0 truncate ${notification.readAt ? "font-medium text-[var(--app-text-secondary)]" : "font-semibold text-[var(--app-text)]"}`}>{notification.title}</span>
                    <span data-notification-preview className="min-w-0 flex-1 truncate text-xs text-[var(--app-text-muted)]" title={notification.body}>{notification.body}</span>
                    <Icon name="chevron" className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-subtle)] transition group-hover:translate-x-0.5 group-hover:text-[var(--app-link)]" />
                  </button>
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[var(--app-text-muted)]">
                  <span className="block">{notification.category}</span>
                  {notification.scopeLabel ? <span className="block text-[10px] text-[var(--app-text-subtle)]">{notification.scopeLabel}</span> : null}
                </td>
                <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[var(--app-text-muted)]">{notification.createdLabel}</td>
                <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[var(--app-text-muted)]">{notification.readLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <NotificationDetailDialog notification={active} onClose={() => setActiveId(null)} />
    </>
  );
}
