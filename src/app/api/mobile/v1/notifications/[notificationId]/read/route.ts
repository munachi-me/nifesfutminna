import { markNotificationRead } from "@/modules/notifications/services/notification-inbox.service";
import { isMobileResponse, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request, context: { params: Promise<{ notificationId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { notificationId } = await context.params;
  const result = await markNotificationRead(session.actor, notificationId, "MEMBER");
  return mobileJson({ ok: true, updated: result.updated });
}
