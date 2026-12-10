import { getCurrentActor } from "@/lib/auth/server";
import { hasAdministrativeAssignment } from "@/lib/rbac/authorize";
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
  searchParams: Promise<{ context?: string; filter?: string; page?: string; updated?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const params = await searchParams;
  const canViewAdmin = hasAdministrativeAssignment(actor);
  const context = params.context === "admin" && canViewAdmin ? "ADMIN" : "MEMBER";
  return (
    <NotificationInboxPage
      actor={actor}
      basePath="/notifications"
      canViewAdmin={canViewAdmin}
      showContextTabs={canViewAdmin}
      context={context}
      filter={readFilter(params.filter)}
      page={Math.max(1, Number(params.page) || 1)}
      updated={params.updated === "1"}
      markAllAction={markAllNotificationsReadAction}
      markReadAction={markNotificationReadSilentAction}
      markUnreadAction={markNotificationUnreadSilentAction}
    />
  );
}
