"use client";

import { useState } from "react";
import { Icon } from "@/components/dashboard/Icon";
import { NotificationDetailDialog, type NotificationDetail } from "./NotificationDetailDialog";
import type { NotificationContext } from "@/modules/notifications/services/notification.service";
import type { CampusKey } from "@/lib/db/campus-constants";

export interface InboxNotification extends NotificationDetail {
  timeLabel: string;
  campusKey?: CampusKey;
}

export function NotificationInbox({
  notifications,
  context,
  markReadAction,
  markUnreadAction,
}: {
  notifications: InboxNotification[];
  context: NotificationContext;
  markReadAction?: (notificationId: string, context: NotificationContext, campusKey?: CampusKey | null) => Promise<unknown>;
  markUnreadAction?: (notificationId: string, context: NotificationContext, campusKey?: CampusKey | null) => Promise<unknown>;
}) {
  const [items, setItems] = useState(notifications);
  const [activeId, setActiveId] = useState<string | null>(null);
  const active = items.find((item) => item.id === activeId) ?? null;

  function open(notification: InboxNotification) {
    setActiveId(notification.id);
    if (!notification.readAt && markReadAction) {
      setItems((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
      void markReadAction(notification.id, context, notification.campusKey);
    }
  }

  function toggleRead(notification: InboxNotification) {
    const nextReadAt = notification.readAt ? null : new Date().toISOString();
    setItems((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: nextReadAt } : item));
    if (notification.readAt) {
      void markUnreadAction?.(notification.id, context, notification.campusKey);
    } else {
      void markReadAction?.(notification.id, context, notification.campusKey);
    }
  }

  return (
    <>
      <ul className="divide-y divide-[var(--app-border)]">
        {items.map((notification) => {
          const unread = !notification.readAt;
          return (
            <li
              key={notification.id}
              data-notification-row
              data-unread={unread ? "true" : "false"}
              className={`group flex w-full items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-[var(--app-surface-muted)] sm:gap-3 sm:px-4 ${
                unread ? "bg-[var(--app-brand-soft)]/35" : ""
              }`}
            >
              <button
                type="button"
                onClick={() => open(notification)}
                aria-label={notification.title}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)] sm:gap-3"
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
              <button
                type="button"
                onClick={() => toggleRead(notification)}
                aria-label={unread ? `Mark ${notification.title} as read` : `Mark ${notification.title} as unread`}
                title={unread ? "Mark as read" : "Mark as unread"}
                className="app-icon-button h-7 w-7 shrink-0"
              >
                <Icon name={unread ? "check" : "bell"} className="h-3.5 w-3.5" />
              </button>
            </li>
          );
        })}
      </ul>
      <NotificationDetailDialog notification={active} onClose={() => setActiveId(null)} />
    </>
  );
}
