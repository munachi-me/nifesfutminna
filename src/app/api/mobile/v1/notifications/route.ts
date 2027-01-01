import { getNotificationInbox } from "@/modules/notifications/services/notification-inbox.service";
import {
  isMobileResponse,
  mapNotification,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";
import type { MobileNotificationResponse } from "@nifes/contracts";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const url = new URL(request.url);
  const page = Number(url.searchParams.get("page") ?? "1");
  const filter = url.searchParams.get("filter") === "unread" ? "unread" : "all";
  const context = url.searchParams.get("context") === "ADMIN" ? "ADMIN" : "MEMBER";
  const inbox = await getNotificationInbox(session.actor, {
    context,
    filter,
    page: Number.isFinite(page) ? page : 1,
  });
  const response: MobileNotificationResponse = {
    notifications: inbox.notifications.map(mapNotification),
    total: inbox.total,
    unread: inbox.unread,
  };
  return mobileJson(response);
}
