import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, PageHeader } from "@/components/ui";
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
            <Card key={notification.id} title={(notification.readAt ? "" : "● ") + notification.title}>
              <p className="text-sm text-slate-700">{notification.body}</p>
              <div className="mt-2 flex items-center gap-3 text-xs text-slate-400">
                <span>{notification.category.toLowerCase()}</span>
                <span>{notification.createdAt.toISOString().slice(0, 16).replace("T", " ")}</span>
                {notification.link ? <a className="text-[var(--app-link)] hover:underline" href={notification.link}>Open</a> : null}
                {!notification.readAt ? (
                  <form action={markNotificationReadAction}>
                    <input type="hidden" name="notificationId" value={notification.id} />
                    <button className="text-slate-500 hover:underline">Mark read</button>
                  </form>
                ) : null}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
