import { getWorkspaceActor } from "@/lib/auth/workspace";
import { NotificationInboxPage } from "@/components/notifications/NotificationInboxPage";
import { markAdminNotificationReadSilentAction, markAllAdminNotificationsReadAction } from "@/app/admin/actions";

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const { filter } = await searchParams;
  return (
    <NotificationInboxPage
      userId={actor.id}
      basePath="/admin/notifications"
      unreadOnly={filter === "unread"}
      markAllAction={markAllAdminNotificationsReadAction}
      markReadAction={markAdminNotificationReadSilentAction}
    />
  );
}
