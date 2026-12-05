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
  const inAppEnabled = preference?.inAppEnabled ?? true;
  const emailEnabled = preference?.emailEnabled ?? true;

  if (inAppEnabled) {
    await prisma.notification.create({
      data: {
        userId: params.userId,
        title: params.title,
        body: params.body,
        category: params.category,
        link: params.link,
      },
    });
  }

  if (params.email && emailEnabled) {
    const user = await prisma.user.findUnique({
      where: { id: params.userId },
      select: { email: true, name: true },
    });
    if (!user?.email) return;
    await sendTemplatedEmail({
      to: user.email,
      template: params.category.toLowerCase(),
      rendered: {
        subject: params.title,
        text: `${params.body}\n\nNIFES FUTMinna`,
        html: `<p>${params.body.replace(/[<>&]/g, "")}</p>`,
      },
    });
  }
}

export async function notifyMany(params: Omit<NotifyParams, "userId"> & { userIds: string[] }): Promise<void> {
  await Promise.all(params.userIds.map((userId) => notify({ ...params, userId })));
}

export async function notifyWelcome(params: { userId: string; name: string; email: string }): Promise<void> {
  await prisma.notification.create({
    data: {
      userId: params.userId,
      title: "Welcome to NIFES FUTMinna",
      body: "Your account is active. General membership is automatic. Apply to units and to your cohort family from your dashboard.",
      category: "SYSTEM",
    },
  });
  await sendTemplatedEmail({
    to: params.email,
    template: "welcome",
    rendered: emailTemplates.welcome(params.name),
  });
}
