import Link from "next/link";
import type { Actor } from "@/lib/rbac/authorize";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { NotificationInbox } from "./NotificationInbox";
import {
  getNotificationInbox,
  type NotificationReadFilter,
} from "@/modules/notifications/services/notification-inbox.service";
import type { NotificationContext } from "@/modules/notifications/services/notification.service";
import type { CampusKey } from "@/lib/db/campus-constants";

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

export async function NotificationInboxPage({
  actor,
  basePath,
  canViewAdmin,
  showContextTabs = true,
  context,
  filter,
  page = 1,
  updated,
  title = "Inbox",
  returnTo,
  readOnly = false,
  markAllAction,
  markReadAction,
  markUnreadAction,
}: {
  actor: Actor;
  basePath: string;
  canViewAdmin: boolean;
  showContextTabs?: boolean;
  context: NotificationContext;
  filter: NotificationReadFilter;
  page?: number;
  updated?: boolean;
  title?: string;
  returnTo?: string;
  readOnly?: boolean;
  markAllAction: (formData: FormData) => void | Promise<void>;
  markReadAction: (notificationId: string, context: NotificationContext, campusKey?: CampusKey | null) => Promise<unknown>;
  markUnreadAction: (notificationId: string, context: NotificationContext, campusKey?: CampusKey | null) => Promise<unknown>;
}) {
  const inbox = await getNotificationInbox(actor, { context, filter, page });
  const contextKey = context.toLowerCase();
  const contextParam = showContextTabs ? `context=${contextKey}` : "";
  const filterKey = filter === "all" ? "" : `filter=${filter}`;
  const withQuery = (...parts: string[]) => {
    const query = parts.filter(Boolean).join("&");
    return query ? `${basePath}?${query}` : basePath;
  };
  const contextHref = (next: NotificationContext) => withQuery(`context=${next.toLowerCase()}`, filterKey);
  const filterHref = (next: NotificationReadFilter) => withQuery(contextParam, next === "all" ? "" : `filter=${next}`);
  const pageHref = (page: number) => withQuery(contextParam, filterKey, `page=${page}`);
  const readCount = inbox.counts.read;
  const unreadLabel = inbox.counts.unread;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Notifications"
        title={title}
        description={
          unreadLabel
            ? `${unreadLabel} unread ${context === "MEMBER" ? "member" : "admin"} notification${unreadLabel === 1 ? "" : "s"}.`
            : "You are all caught up in this category."
        }
        actions={
          !readOnly && inbox.counts.unread ? (
            <form action={markAllAction}>
              <input type="hidden" name="context" value={context} />
              {returnTo ? <input type="hidden" name="returnTo" value={returnTo} /> : null}
              <PendingButton label={`Mark ${context === "MEMBER" ? "member" : "admin"} read`} pendingLabel="Marking…" variant="secondary" />
            </form>
          ) : null
        }
      />

      {updated ? <Notice tone="success">Notifications marked as read.</Notice> : null}

      <section className="app-panel" aria-label="Notifications">
        <div className="app-panel-header">
          {showContextTabs ? (
            <div className="app-campus-tabs" role="tablist" aria-label="Notification category">
              <Link
                href={contextHref("MEMBER")}
                role="tab"
                aria-selected={context === "MEMBER"}
                className={`app-campus-tab ${context === "MEMBER" ? "app-campus-tab--active" : ""}`}
              >
                Member{inbox.counts.memberUnread ? ` (${inbox.counts.memberUnread})` : ""}
              </Link>
              {canViewAdmin ? (
                <Link
                  href={contextHref("ADMIN")}
                  role="tab"
                  aria-selected={context === "ADMIN"}
                  className={`app-campus-tab ${context === "ADMIN" ? "app-campus-tab--active" : ""}`}
                >
                  Admin{inbox.counts.adminUnread ? ` (${inbox.counts.adminUnread})` : ""}
                </Link>
              ) : null}
            </div>
          ) : (
            <span className="text-xs font-semibold text-[var(--app-text-secondary)]">
              {context === "MEMBER" ? "Member notifications" : "Administrative notifications"}
            </span>
          )}
          <span className="text-[10px] text-[var(--app-text-subtle)]">
            Showing {inbox.notifications.length} of {inbox.counts.total}
          </span>
        </div>

        <div className="app-panel-header border-t-0 py-2">
          <div className="app-campus-tabs" role="tablist" aria-label={`${context === "MEMBER" ? "Member" : "Admin"} notification filter`}>
            {([
              ["all", `All (${inbox.counts.total})`],
              ["unread", `Unread (${inbox.counts.unread})`],
              ["read", `Read (${readCount})`],
            ] as const).map(([value, label]) => (
              <Link
                key={value}
                href={filterHref(value)}
                role="tab"
                aria-selected={filter === value}
                className={`app-campus-tab ${filter === value ? "app-campus-tab--active" : ""}`}
              >
                {label}
              </Link>
            ))}
          </div>
        </div>

        {inbox.notifications.length === 0 ? (
          <EmptyState
            title={filter === "unread" ? "No unread notifications" : filter === "read" ? "No read notifications" : "No notifications yet"}
            message={
              context === "MEMBER"
                ? "Membership decisions, programs and member updates will appear here."
                : "Administrative reviews, assignments and operational updates will appear here."
            }
          />
        ) : (
          <NotificationInbox
            notifications={inbox.notifications.map((notification) => ({
              id: notification.id,
              title: notification.title,
              body: notification.body,
              category: notification.category,
              link: notification.link,
              createdAt: notification.createdAt.toISOString(),
              readAt: notification.readAt?.toISOString() ?? null,
              campusKey: notification.campusKey,
              timeLabel: timeAgo(notification.createdAt),
            }))}
            context={context}
            markReadAction={readOnly ? undefined : markReadAction}
            markUnreadAction={readOnly ? undefined : markUnreadAction}
          />
        )}

        {inbox.pageCount > 1 ? (
          <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] px-3 py-2.5" aria-label="Notification pages">
            <p className="text-[11px] text-[var(--app-text-muted)]">Page {inbox.page} of {inbox.pageCount}</p>
            <div className="flex items-center gap-1.5">
              {inbox.page > 1 ? <Link href={pageHref(inbox.page - 1)} className="btn-secondary px-2.5 py-1 text-[11px]">Previous</Link> : null}
              {inbox.page < inbox.pageCount ? <Link href={pageHref(inbox.page + 1)} className="btn-secondary px-2.5 py-1 text-[11px]">Next</Link> : null}
            </div>
          </nav>
        ) : null}
      </section>
    </div>
  );
}
