import { prisma } from "@/lib/db/client";
import { updateNotificationPreferences } from "@/modules/notifications/services/notification.service";
import {
  isMobileResponse,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";
import type { MobileNotificationPreferences } from "@nifes/contracts";

const DEFAULTS: MobileNotificationPreferences = {
  emailEnabled: true,
  inAppEnabled: true,
  pushEnabled: true,
  applicationUpdates: true,
  announcementUpdates: true,
  programUpdates: true,
  attendanceUpdates: true,
  serviceUpdates: true,
  birthdayUpdates: true,
};

export async function GET(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const preference = await prisma.notificationPreference.findUnique({ where: { userId: session.actor.id } });
  if (!preference) return mobileJson({ preferences: DEFAULTS });
  return mobileJson({
    preferences: {
      emailEnabled: preference.emailEnabled,
      inAppEnabled: preference.inAppEnabled,
      pushEnabled: preference.pushEnabled,
      applicationUpdates: preference.applicationUpdates,
      announcementUpdates: preference.announcementUpdates,
      programUpdates: preference.programUpdates,
      attendanceUpdates: preference.attendanceUpdates,
      serviceUpdates: preference.serviceUpdates,
      birthdayUpdates: preference.birthdayUpdates,
    } satisfies MobileNotificationPreferences,
  });
}

export async function PATCH(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as Partial<MobileNotificationPreferences> | null;
  if (!body) return mobileJson({ error: "INVALID_BODY" }, { status: 400 });
  const current = await prisma.notificationPreference.findUnique({ where: { userId: session.actor.id } });
  const next = { ...DEFAULTS, ...(current ?? {}), ...body };
  await updateNotificationPreferences(session.actor.id, {
    emailEnabled: Boolean(next.emailEnabled),
    inAppEnabled: Boolean(next.inAppEnabled),
    pushEnabled: Boolean(next.pushEnabled),
    applicationUpdates: Boolean(next.applicationUpdates),
    announcementUpdates: Boolean(next.announcementUpdates),
    programUpdates: Boolean(next.programUpdates),
    attendanceUpdates: Boolean(next.attendanceUpdates),
    serviceUpdates: Boolean(next.serviceUpdates),
    birthdayUpdates: Boolean(next.birthdayUpdates),
  });
  return mobileJson({ preferences: next });
}
