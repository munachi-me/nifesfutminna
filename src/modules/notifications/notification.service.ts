import { prisma } from "@/lib/db/client";

export type NotificationCategory =
  | "VERIFICATION" | "MEMBERSHIP" | "PROGRAM" | "ANNOUNCEMENT" | "SERVICE" | "SECURITY" | "SYSTEM";

export async function notify(params: {
  userId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  email?: boolean;
}): Promise<void> {
  await prisma.notification.create({
    data: { userId: params.userId, title: params.title, body: params.body, category: params.category },
  });
  if (params.email) {
    const prefs = await prisma.notificationPreference.findUnique({ where: { userId: params.userId } });
    if (!prefs || prefs.emailEnabled) {
      const { queueEmail } = await import("./email");
      await queueEmail({ userId: params.userId, title: params.title, body: params.body, category: params.category });
    }
  }
}
