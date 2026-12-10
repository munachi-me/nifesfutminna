import { getWorkspaceActor } from "@/lib/auth/workspace";
import { NotificationInboxPage } from "@/components/notifications/NotificationInboxPage";
import type { NotificationReadFilter } from "@/modules/notifications/services/notification-inbox.service";
import {
  markAdminNotificationReadSilentAction,
  markAdminNotificationUnreadSilentAction,
  markAllAdminNotificationsReadAction,
} from "@/app/admin/actions";

function readFilter(value?: string): NotificationReadFilter {
  return value === "unread" || value === "read" ? value : "all";
}

export default async function AdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string; updated?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const params = await searchParams;
  const basePath = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const inboxPath = `${basePath}/notifications`;
  return (
    <NotificationInboxPage
      actor={actor}
      basePath={inboxPath}
      canViewAdmin
      showContextTabs={false}
      context="ADMIN"
      filter={readFilter(params.filter)}
      page={Math.max(1, Number(params.page) || 1)}
      updated={params.updated === "1"}
      title="Admin notifications"
      returnTo={inboxPath}
      markAllAction={markAllAdminNotificationsReadAction}
      markReadAction={markAdminNotificationReadSilentAction}
      markUnreadAction={markAdminNotificationUnreadSilentAction}
    />
  );
}
