import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { EmptyState, PageHeader } from "@/components/ui";
import { markAllNotificationsReadAction, markNotificationReadAction } from "../actions";

export default async function NotificationsPage() {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const notifications = await prisma.notification.findMany({
    where: { userId: actor.id },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Notifications"
        title="Your notification centre"
        description="Membership decisions, programs and administrative updates."
        actions={
          notifications.some((n) => !n.readAt) ? (
            <form action={markAllNotificationsReadAction}>
              <button className="btn-secondary">Mark all read</button>
            </form>
          ) : null
        }
      />
      {notifications.length === 0 ? <EmptyState message="No notifications yet." /> : (
        <div className="space-y-2">
          {notifications.map((notification) => (
            <article key={notification.id} className="surface-card rounded-xl px-3 py-2.5">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold leading-5 text-[var(--app-text)]">
                    {notification.readAt ? null : <span className="mr-1 text-[var(--app-brand-solid)]">●</span>}
                    {notification.title}
                  </p>
                  <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--app-text-muted)]">{notification.body}</p>
                </div>
                <span className="shrink-0 rounded-full bg-[var(--app-surface-muted)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--app-text-subtle)]">
                  {notification.category.toLowerCase()}
                </span>
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-[var(--app-text-subtle)]">
                <span>{notification.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span>
                {notification.link ? <a className="font-semibold text-[var(--app-link)] hover:underline" href={notification.link}>Open</a> : null}
                {!notification.readAt ? (
                  <form action={markNotificationReadAction}>
                    <input type="hidden" name="notificationId" value={notification.id} />
                    <button className="font-semibold text-[var(--app-text-secondary)] hover:underline">Mark read</button>
                  </form>
                ) : null}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
