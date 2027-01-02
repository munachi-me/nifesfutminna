import { archiveAnnouncement, publishAnnouncement } from "@/modules/announcements/announcement.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function PATCH(request: Request, context: { params: Promise<{ announcementId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { announcementId } = await context.params;
  const body = (await request.json().catch(() => null)) as { action?: "publish" | "archive" } | null;
  if (body?.action !== "publish" && body?.action !== "archive") return mobileError("INVALID_ACTION", 400);
  const result = body.action === "publish"
    ? await publishAnnouncement(session.actor, announcementId)
    : await archiveAnnouncement(session.actor, announcementId);
  if (!result.ok) {
    const status = result.reason === "FORBIDDEN" ? 403 : result.reason === "NOT_FOUND" ? 404 : 400;
    return mobileError(result.reason, status);
  }
  return mobileJson({ ok: true });
}
