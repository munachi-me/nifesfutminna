import Link from "next/link";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { EmptyState, PageHeader } from "@/components/ui";
import { markAllNotificationsReadAction, markNotificationReadSilentAction } from "../actions";
import { PendingButton } from "@/components/PendingButton";
import { NotificationInbox } from "@/components/notifications/NotificationInbox";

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
              <PendingButton label="Mark all read" pendingLabel="Marking…" variant="secondary" />
            </form>
          ) : null
        }
      />

      <section className="app-panel" aria-label="Notifications">
        <div className="app-panel-header">
          <div className="app-campus-tabs" role="tablist" aria-label="Notification filter">
            <Link
              href="/notifications"
              role="tab"
              aria-selected={!unreadOnly}
              className={`app-campus-tab ${!unreadOnly ? "app-campus-tab--active" : ""}`}
            >
              All ({totalCount})
            </Link>
            <Link
              href="/notifications?filter=unread"
              role="tab"
              aria-selected={unreadOnly}
              className={`app-campus-tab ${unreadOnly ? "app-campus-tab--active" : ""}`}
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
          <NotificationInbox
            notifications={notifications.map((notification) => ({
              id: notification.id,
              title: notification.title,
              body: notification.body,
              category: notification.category,
              link: notification.link,
              createdAt: notification.createdAt.toISOString(),
              readAt: notification.readAt?.toISOString() ?? null,
              timeLabel: timeAgo(notification.createdAt),
            }))}
            markReadAction={markNotificationReadSilentAction}
          />
        )}
      </section>
    </div>
  );
}
