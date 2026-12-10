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
  searchParams: Promise<{ context?: string; filter?: string; page?: string; updated?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const params = await searchParams;
  const context = params.context === "admin" ? "ADMIN" : "MEMBER";
  const basePath = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  return (
    <NotificationInboxPage
      actor={actor}
      basePath={`${basePath}/notifications`}
      canViewAdmin
      context={context}
      filter={readFilter(params.filter)}
      page={Math.max(1, Number(params.page) || 1)}
      updated={params.updated === "1"}
      markAllAction={markAllAdminNotificationsReadAction}
      markReadAction={markAdminNotificationReadSilentAction}
      markUnreadAction={markAdminNotificationUnreadSilentAction}
    />
  );
}
