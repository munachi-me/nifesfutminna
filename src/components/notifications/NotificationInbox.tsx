"use client";

import Link from "next/link";
import { useState } from "react";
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

  function markRead(notification: InboxNotification) {
    if (notification.readAt || !markReadAction) return;
    setItems((current) => current.map((item) => item.id === notification.id ? { ...item, readAt: new Date().toISOString() } : item));
    void markReadAction(notification.id);
  }

  return (
    <>
      <ul>
        {items.map((notification) => (
          <li key={notification.id} className="border-b border-[var(--app-border)] last:border-b-0">
            <div className="flex gap-3 px-4 py-3 transition-colors hover:bg-[var(--app-surface-muted)]">
              <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${notification.readAt ? "bg-transparent" : "bg-[var(--app-brand-solid)]"}`} aria-hidden />
              <div className="min-w-0 flex-1">
                <button type="button" onClick={() => open(notification)} className="block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]">
                  <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                    <span className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className={`text-[13px] leading-5 ${notification.readAt ? "font-medium text-[var(--app-text-secondary)]" : "font-semibold text-[var(--app-text)]"}`}>
                        {notification.title}
                      </span>
                      {!notification.readAt ? (
                        <span className="rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">
                          Unread
                        </span>
                      ) : null}
                    </span>
                    <time dateTime={notification.createdAt} className="shrink-0 text-[10px] text-[var(--app-text-subtle)]">{notification.timeLabel}</time>
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs leading-5 text-[var(--app-text-muted)]">{notification.body}</span>
                </button>
                <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px]">
                  <span className="font-medium uppercase tracking-wide text-[var(--app-text-subtle)]">{notification.category.toLowerCase()}</span>
                  {notification.link ? (
                    <Link href={notification.link} className="font-semibold text-[var(--app-link)] hover:underline">Open</Link>
                  ) : null}
                  {!notification.readAt ? (
                    <button type="button" onClick={() => markRead(notification)} className="app-link-action text-xs">Mark read</button>
                  ) : null}
                </div>
              </div>
            </div>
          </li>
        ))}
      </ul>
      <NotificationDetailDialog notification={active} onClose={() => setActiveId(null)} />
    </>
  );
}
