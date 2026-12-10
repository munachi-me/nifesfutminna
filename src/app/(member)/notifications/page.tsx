import { getCurrentActor } from "@/lib/auth/server";
import { NotificationInboxPage } from "@/components/notifications/NotificationInboxPage";
import type { NotificationReadFilter } from "@/modules/notifications/services/notification-inbox.service";
import {
  markAllNotificationsReadAction,
  markNotificationReadSilentAction,
  markNotificationUnreadSilentAction,
} from "../actions";

function readFilter(value?: string): NotificationReadFilter {
  return value === "unread" || value === "read" ? value : "all";
}

export default async function NotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string; updated?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const params = await searchParams;
  return (
    <NotificationInboxPage
      actor={actor}
      basePath="/notifications"
      canViewAdmin={false}
      showContextTabs={false}
      context="MEMBER"
      filter={readFilter(params.filter)}
      page={Math.max(1, Number(params.page) || 1)}
      updated={params.updated === "1"}
      title="Notifications"
      markAllAction={markAllNotificationsReadAction}
      markReadAction={markNotificationReadSilentAction}
      markUnreadAction={markNotificationUnreadSilentAction}
    />
  );
}
