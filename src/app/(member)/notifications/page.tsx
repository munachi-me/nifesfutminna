import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { EmptyState, PageHeader } from "@/components/ui";
import { markAllNotificationsReadAction, markNotificationReadAction } from "../actions";

function timeAgo(date: Date): string {
  const seconds = Math.floor((Date.now() - date.getTime()) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { filter } = await searchParams;
  const unreadOnly = filter === "unread";

  const [notifications, unreadCount, totalCount] = await Promise.all([
    prisma.notification.findMany({
      where: { userId: actor.id, ...(unreadOnly ? { readAt: null } : {}) },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    prisma.notification.count({ where: { userId: actor.id, readAt: null } }),
    prisma.notification.count({ where: { userId: actor.id } }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Notifications"
        title="Inbox"
        description={unreadCount ? `${unreadCount} unread notification${unreadCount === 1 ? "" : "s"}.` : "You are all caught up."}
        actions={
          unreadCount ? (
            <form action={markAllNotificationsReadAction}>
              <button className="btn-secondary">Mark all read</button>
            </form>
          ) : null
        }
      />

      <section className="app-panel" aria-label="Notifications">
        <div className="app-panel-header">
          <div className="flex items-center gap-1">
            <Link
              href="/notifications"
              aria-current={!unreadOnly ? "page" : undefined}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${!unreadOnly ? "bg-[var(--app-surface-strong)] text-[var(--app-text)]" : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"}`}
            >
              All ({totalCount})
            </Link>
            <Link
              href="/notifications?filter=unread"
              aria-current={unreadOnly ? "page" : undefined}
              className={`rounded-md px-2.5 py-1 text-xs font-medium ${unreadOnly ? "bg-[var(--app-surface-strong)] text-[var(--app-text)]" : "text-[var(--app-text-muted)] hover:text-[var(--app-text)]"}`}
            >
              Unread ({unreadCount})
            </Link>
          </div>
          <span className="text-[10px] text-[var(--app-text-subtle)]">
            Showing {notifications.length} of {unreadOnly ? unreadCount : totalCount}
          </span>
        </div>

        {notifications.length === 0 ? (
          <EmptyState title={unreadOnly ? "No unread notifications" : "No notifications yet"} message={unreadOnly ? "Everything in your inbox has been read." : "Membership decisions, programs and administrative updates will appear here."} />
        ) : (
          <ul>
            {notifications.map((notification) => (
              <li key={notification.id} className="border-b border-[var(--app-border)] last:border-b-0">
                <div className="flex gap-3 px-4 py-3 transition-colors hover:bg-[var(--app-surface-muted)]">
                  <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${notification.readAt ? "bg-transparent" : "bg-[var(--app-brand-solid)]"}`} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                      <div className="flex min-w-0 flex-wrap items-center gap-2">
                        <p className={`text-[13px] leading-5 ${notification.readAt ? "font-medium text-[var(--app-text-secondary)]" : "font-semibold text-[var(--app-text)]"}`}>
                          {notification.title}
                        </p>
                        {!notification.readAt ? (
                          <span className="rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">
                            Unread
                          </span>
                        ) : null}
                      </div>
                      <time
                        dateTime={notification.createdAt.toISOString()}
                        title={notification.createdAt.toLocaleString("en-NG", { timeZone: "Africa/Lagos" })}
                        className="shrink-0 text-[10px] text-[var(--app-text-subtle)]"
                      >
                        {timeAgo(notification.createdAt)}
                      </time>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--app-text-muted)]">{notification.body}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[10px]">
                      <span className="font-medium uppercase tracking-wide text-[var(--app-text-subtle)]">{notification.category.toLowerCase()}</span>
                      {notification.link ? (
                        <Link href={notification.link} className="font-semibold text-[var(--app-link)] hover:underline">Open</Link>
                      ) : null}
                      {!notification.readAt ? (
                        <form action={markNotificationReadAction}>
                          <input type="hidden" name="notificationId" value={notification.id} />
                          <button className="font-medium text-[var(--app-text-muted)] hover:text-[var(--app-text)] hover:underline">Mark read</button>
                        </form>
                      ) : null}
                    </div>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
