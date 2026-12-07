import { prisma } from "@/lib/db/client";
import { sendTemplatedEmail } from "./email.service";
import { emailTemplates } from "../templates";

export type NotificationCategory =
  | "MEMBERSHIP"
  | "PROGRAM"
  | "ANNOUNCEMENT"
  | "SERVICE"
  | "SECURITY"
  | "SYSTEM";

export interface NotifyParams {
  userId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  link?: string;
  email?: boolean;
}

/**
 * In-app notification is always attempted. Email is sent only when requested
 * and the member has not disabled email notifications. Email failure never
 * rolls back the in-app record.
 */
export async function notify(params: NotifyParams): Promise<void> {
  const preference = await prisma.notificationPreference.findUnique({ where: { userId: params.userId } });
  const essential = params.category === "SECURITY" || params.category === "SYSTEM";
  const inAppEnabled = (preference?.inAppEnabled ?? true) || essential;
  const emailEnabled = (preference?.emailEnabled ?? true) || essential;
  const categoryEnabled = isCategoryEnabled(preference, params.category);

  let notificationId: string | undefined;
  if (inAppEnabled && categoryEnabled) {
    const notification = await prisma.notification.create({
      data: {
        userId: params.userId,
        title: params.title,
        body: params.body,
        category: params.category,
        link: params.link,
      },
    });
    notificationId = notification.id;
  }

  if (params.email && emailEnabled && categoryEnabled) {
    const user = await prisma.user.findUnique({
      where: { id: params.userId },
      select: { email: true, name: true },
    });
    if (!user?.email) return;
    await sendTemplatedEmail({
      to: user.email,
      template: `notification-${params.category.toLowerCase()}`,
      rendered: emailTemplates.notification({
        title: params.title,
        body: params.body,
        category: params.category,
        link: params.link,
      }),
      options: {
        category: params.category,
        relatedUserId: params.userId,
        entityType: "Notification",
        entityId: notificationId,
        dedupeKey: notificationId ? `notification:${notificationId}` : undefined,
      },
    });
  }
}

function isCategoryEnabled(
  preference: {
    applicationUpdates: boolean;
    announcementUpdates: boolean;
    programUpdates: boolean;
    attendanceUpdates: boolean;
    serviceUpdates: boolean;
  } | null,
  category: NotificationCategory,
): boolean {
  if (!preference) return true;
  switch (category) {
    case "MEMBERSHIP":
      return preference.applicationUpdates;
    case "ANNOUNCEMENT":
      return preference.announcementUpdates;
    case "PROGRAM":
      return preference.programUpdates;
    case "SERVICE":
      return preference.serviceUpdates;
    case "SECURITY":
    case "SYSTEM":
      return true;
    default:
      return true;
  }
}

export async function notifyMany(params: Omit<NotifyParams, "userId"> & { userIds: string[] }): Promise<void> {
  await Promise.all(params.userIds.map((userId) => notify({ ...params, userId })));
}

export async function updateNotificationPreferences(
  userId: string,
  data: {
    emailEnabled: boolean;
    inAppEnabled: boolean;
    applicationUpdates: boolean;
    announcementUpdates: boolean;
    programUpdates: boolean;
    attendanceUpdates: boolean;
    serviceUpdates: boolean;
  },
): Promise<void> {
  await prisma.notificationPreference.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
  });
}

export async function notifyWelcome(params: { userId: string; name: string; email: string }): Promise<void> {
  await prisma.notification.create({
    data: {
      userId: params.userId,
      title: "Welcome to NIFES FUTMinna",
      body: "Your account has been created. Enter the 6-digit verification code sent to your email to open your member dashboard. After verification you can apply to units and your forum family.",
      category: "SYSTEM",
    },
  });
  await sendTemplatedEmail({
    to: params.email,
    template: "welcome",
    rendered: emailTemplates.welcome(params.name),
    options: {
      category: "SYSTEM",
      relatedUserId: params.userId,
      dedupeKey: `welcome:${params.userId}`,
    },
  });
}
