import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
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

export default async function SuperAdminNotificationsPage({
  searchParams,
}: {
  searchParams: Promise<{ filter?: string; page?: string; updated?: string }>;
}) {
  const actor = await requireSuperAdmin();
  const params = await searchParams;
  const basePath = "/super-admin/system/notifications";
  return (
    <NotificationInboxPage
      actor={actor}
      basePath={basePath}
      canViewAdmin
      showContextTabs={false}
      context="ADMIN"
      filter={readFilter(params.filter)}
      page={Math.max(1, Number(params.page) || 1)}
      updated={params.updated === "1"}
      title="Admin notifications"
      readOnly
      returnTo={basePath}
      markAllAction={markAllAdminNotificationsReadAction}
      markReadAction={markAdminNotificationReadSilentAction}
      markUnreadAction={markAdminNotificationUnreadSilentAction}
    />
  );
}
