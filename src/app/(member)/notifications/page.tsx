import { getCurrentActor } from "@/lib/auth/server";
import { NotificationInboxPage } from "@/components/notifications/NotificationInboxPage";
import { markAllNotificationsReadAction, markNotificationReadSilentAction } from "../actions";

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const { filter } = await searchParams;
  return (
    <NotificationInboxPage
      userId={actor.id}
      basePath="/notifications"
      unreadOnly={filter === "unread"}
      markAllAction={markAllNotificationsReadAction}
      markReadAction={markNotificationReadSilentAction}
    />
  );
}
