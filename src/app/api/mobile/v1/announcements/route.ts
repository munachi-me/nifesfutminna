import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";
import { isMobileResponse, mapAnnouncement, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const announcements = await listAnnouncementsForMember(session.actor.id);
  return mobileJson({ announcements: announcements.map(mapAnnouncement) });
}
