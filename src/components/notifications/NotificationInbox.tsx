"use client";

import { useState } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { NotificationDetailDialog, type NotificationDetail } from "./NotificationDetailDialog";

export interface InboxNotification extends NotificationDetail {
  timeLabel: string;
}

export function NotificationInbox({
  notifications,
  markReadAction,
}: {
  notifications: InboxNotification[];
  markReadAction?: (notificationId: string) => Promise<unknown>;
}) {
  const [items, setItems] = useState(notifications);
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = items.find((item) => item.id === activeId) ?? null;

  function open(notification: InboxNotification) {
    setActiveId(notification.id);
    if (!notification.readAt && markReadAction) {
      setItems((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
      void markReadAction(notification.id);
    }
  }

  return (
    <>
      <ul className="divide-y divide-[var(--app-border)]">
        {items.map((notification) => {
          const unread = !notification.readAt;
          return (
            <li key={notification.id}>
              <button
                type="button"
                onClick={() => open(notification)}
                aria-label={notification.title}
                data-notification-row
                data-unread={unread ? "true" : "false"}
                className={`group flex w-full cursor-pointer items-center gap-2.5 px-3 py-2.5 text-left transition-colors hover:bg-[var(--app-surface-muted)] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--app-brand-solid)] active:bg-[var(--app-surface-strong)] sm:gap-3 sm:px-4 ${
                  unread ? "bg-[var(--app-brand-soft)]/35" : ""
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${unread ? "bg-[var(--app-brand-solid)]" : "bg-transparent"}`}
                  aria-hidden
                />
                <span className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
                  <span className={`max-w-[58%] shrink-0 truncate text-[13px] leading-5 ${unread ? "font-semibold text-[var(--app-text)]" : "font-medium text-[var(--app-text-secondary)]"}`}>
                    {notification.title}
                  </span>
                  <span
                    data-notification-preview
                    className="min-w-0 flex-1 truncate text-xs leading-5 text-[var(--app-text-muted)]"
                    title={notification.body}
                  >
                    {notification.body}
                  </span>
                  <span className="hidden shrink-0 rounded-full bg-[var(--app-surface-muted)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--app-text-subtle)] lg:inline-flex">
                    {notification.category.toLowerCase()}
                  </span>
                </span>
                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  <time dateTime={notification.createdAt} className="text-[10px] text-[var(--app-text-subtle)]">
                    {notification.timeLabel}
                  </time>
                  <span className="text-[8px] font-bold uppercase tracking-wide text-[var(--app-text-subtle)] lg:hidden">
                    {notification.category.toLowerCase()}
                  </span>
                </div>
                <Icon name="chevron" className="h-3.5 w-3.5 shrink-0 text-[var(--app-text-subtle)] transition group-hover:translate-x-0.5 group-hover:text-[var(--app-link)]" />
              </button>
            </li>
          );
        })}
      </ul>
      <NotificationDetailDialog notification={active} onClose={() => setActiveId(null)} />
    </>
  );
}
