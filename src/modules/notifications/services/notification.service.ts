import { prisma } from "@/lib/db/client";
import { sendTemplatedEmail } from "./email.service";
import { sendPushToUser } from "./push.service";
import { emailTemplates } from "../templates";

export type NotificationCategory =
  | "MEMBERSHIP"
  | "PROGRAM"
  | "ANNOUNCEMENT"
  | "SERVICE"
  | "BIRTHDAY"
  | "SECURITY"
  | "SYSTEM";

export type NotificationContext = "MEMBER" | "ADMIN";
export type NotificationScopeType = "CAMPUS" | "UNIT" | "FAMILY" | "DCG" | "SYSTEM";

export interface NotificationScope {
  type: NotificationScopeType;
  id?: string | null;
  campusId?: string | null;
}

export interface NotifyParams {
  userId: string;
  title: string;
  body: string;
  category: NotificationCategory;
  context?: NotificationContext;
  scope?: NotificationScope;
  link?: string;
  email?: boolean;
  dedupeKey?: string;
  /** In-app notifications tied to short-lived content disappear with it. */
  expiresAt?: Date;
  birthdayNoteId?: string;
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
  const pushEnabled = (preference?.pushEnabled ?? true) || essential;
  const categoryEnabled = isCategoryEnabled(preference, params.category);

  let notificationId: string | undefined;
  if (inAppEnabled && categoryEnabled) {
    try {
      const notification = await prisma.notification.create({
        data: {
          userId: params.userId,
          title: params.title,
          body: params.body,
          category: params.category,
          recipientContext: params.context ?? "MEMBER",
          recipientScopeType: params.context === "ADMIN" ? (params.scope?.type ?? "SYSTEM") : null,
          recipientScopeId: params.context === "ADMIN" ? (params.scope?.id ?? null) : null,
          scopeCampusId: params.context === "ADMIN" ? (params.scope?.campusId ?? null) : null,
          link: params.link,
          birthdayNoteId: params.birthdayNoteId,
          expiresAt: params.expiresAt,
          dedupeKey: params.dedupeKey,
        },
      });
      notificationId = notification.id;
    } catch (error) {
      // A duplicate dedupe key means a previous run already delivered this
      // notification. Treat retries as successful and skip email as well.
      if (typeof error === "object" && error !== null && "code" in error && (error as { code?: string }).code === "P2002") return;
      throw error;
    }
  }

  let pushSent = 0;
  if (pushEnabled && categoryEnabled) {
    const push = await sendPushToUser(params.userId, {
      title: params.title,
      body: params.body,
      url: params.link ?? "/notifications",
      notificationId: notificationId ?? null,
      category: params.category,
    }).catch(() => ({ sent: 0, failed: 0, skipped: true }));
    pushSent = push.sent;
  }

  // Routine email is a fallback for members without a working push channel.
  // Security and account notices always use email when requested.
  if (params.email && emailEnabled && categoryEnabled && (essential || pushSent === 0)) {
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
        dedupeKey: params.dedupeKey ? `${params.dedupeKey}:email` : notificationId ? `notification:${notificationId}` : undefined,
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
    birthdayUpdates: boolean;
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
    case "BIRTHDAY":
      return preference.birthdayUpdates;
    case "SECURITY":
    case "SYSTEM":
      return true;
    default:
      return true;
  }
}

export async function notifyMany(
  params: Omit<NotifyParams, "userId" | "dedupeKey"> & {
    userIds: string[];
    dedupeKey?: string | ((userId: string) => string);
  },
): Promise<void> {
  const { userIds, dedupeKey, ...rest } = params;
  await Promise.all(
    userIds.map((userId) =>
      notify({
        ...rest,
        userId,
        dedupeKey: typeof dedupeKey === "function" ? dedupeKey(userId) : dedupeKey,
      }),
    ),
  );
}

export async function updateNotificationPreferences(
  userId: string,
  data: {
    emailEnabled: boolean;
    inAppEnabled: boolean;
    pushEnabled: boolean;
    applicationUpdates: boolean;
    announcementUpdates: boolean;
    programUpdates: boolean;
    attendanceUpdates: boolean;
    serviceUpdates: boolean;
    birthdayUpdates: boolean;
  },
): Promise<void> {
  await prisma.notificationPreference.upsert({
    where: { userId },
    update: data,
    create: { userId, ...data },
  });
}

/**
 * Sends the welcome email only after the account is verified. The delivery
 * record's dedupe key is the database-backed idempotency guard, so retries and
 * repeated verification callbacks cannot send a second welcome message.
 */
export async function sendVerifiedWelcome(params: { userId: string }): Promise<{ sent: boolean; reason?: string }> {
  const user = await prisma.user.findUnique({
    where: { id: params.userId },
    select: { id: true, name: true, email: true, emailVerified: true },
  });
  if (!user?.email) return { sent: false, reason: "USER_NOT_FOUND" };
  if (!user.emailVerified) return { sent: false, reason: "NOT_VERIFIED" };

  const dedupeKey = `welcome-verified:${user.id}`;
  const existing = await prisma.emailDeliveryRecord.findUnique({ where: { dedupeKey } });
  if (existing) return { sent: existing.status === "SENT", reason: existing.status };

  await prisma.notification.create({
    data: {
      userId: user.id,
      title: "Welcome to NIFES FUTMinna",
      body: "Your email is verified and your member account is active. Open your dashboard to explore units, your forum family and upcoming programs.",
      category: "SYSTEM",
      recipientContext: "MEMBER",
      link: "/dashboard",
    },
  });

  const sent = await sendTemplatedEmail({
    to: user.email,
    template: "welcome",
    rendered: emailTemplates.welcome(user.name),
    options: {
      category: "SYSTEM",
      relatedUserId: user.id,
      dedupeKey,
    },
  });
  return { sent, reason: sent ? undefined : "DELIVERY_FAILED" };
}
