import { markAllNotificationsRead } from "@/modules/notifications/services/notification-inbox.service";
import { isMobileResponse, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const result = await markAllNotificationsRead(session.actor, "MEMBER");
  return mobileJson({ ok: true, updated: result.updated });
}
