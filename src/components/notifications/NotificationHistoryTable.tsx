"use client";

import { useState } from "react";
import { NotificationDetailDialog, type NotificationDetail } from "./NotificationDetailDialog";

export interface NotificationHistoryItem extends NotificationDetail {
  recipient: string;
  createdLabel: string;
  readLabel: string;
}

export function NotificationHistoryTable({ notifications }: { notifications: NotificationHistoryItem[] }) {
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = notifications.find((item) => item.id === activeId) ?? null;

  return (
    <>
      <div className="overflow-x-auto">
        <table className="min-w-full text-sm">
          <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
            <tr><th className="px-3 py-3">Member</th><th className="px-3 py-3">Title</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Created</th><th className="px-3 py-3">Read</th></tr>
          </thead>
          <tbody className="divide-y divide-[var(--app-border)]">
            {notifications.map((notification) => (
              <tr key={notification.id} className="align-top transition-colors hover:bg-[var(--app-surface-muted)]">
                <td className="px-3 py-3 text-[var(--app-text-secondary)]">{notification.recipient}</td>
                <td className="max-w-80 px-3 py-3">
                  <button type="button" onClick={() => setActiveId(notification.id)} className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]">
                    <span className="block truncate font-medium text-[var(--app-text-secondary)]">{notification.title}</span>
                    <span className="block truncate text-xs text-[var(--app-text-muted)]">{notification.body}</span>
                  </button>
                </td>
                <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{notification.category}</td>
                <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{notification.createdLabel}</td>
                <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{notification.readLabel}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <NotificationDetailDialog notification={active} onClose={() => setActiveId(null)} />
    </>
  );
}
