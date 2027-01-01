import { prisma } from "@/lib/db/client";
import { expoPushProvider, getExpoPushReceipts } from "../providers/expo-push.provider";
import { webPushProvider } from "../providers/web-push.provider";
import type { PushPayload, PushSendResult, PushTarget } from "../types/push";

export interface PushDeliveryResult {
  sent: number;
  failed: number;
  skipped: boolean;
}

export interface ExpoReceiptResult {
  checked: number;
  invalid: number;
  failed: number;
  pending: number;
}

const RECEIPT_MIN_AGE_MS = 5 * 60_000;
const RECEIPT_MAX_AGE_MS = 24 * 60 * 60_000;

/** Device-level delivery. Business logic only sees whether a push went out. */
export async function sendPushToUser(userId: string, payload: PushPayload): Promise<PushDeliveryResult> {
  const devices = await prisma.pushDevice.findMany({
    where: { userId, enabled: true },
    select: { token: true, kind: true, endpoint: true, p256dh: true, auth: true },
  });
  if (devices.length === 0) return { sent: 0, failed: 0, skipped: true };

  const nativeTargets: PushTarget[] = devices
    .filter((device) => device.kind === "EXPO")
    .map((device) => ({ token: device.token }));
  const webTargets: PushTarget[] = devices
    .filter((device) => device.kind === "WEB")
    .map((device) => ({ token: device.token, endpoint: device.endpoint, p256dh: device.p256dh, auth: device.auth }));

  const results: PushSendResult[] = [];
  if (nativeTargets.length) results.push(...(await expoPushProvider.send(nativeTargets, payload)));
  if (webTargets.length && webPushProvider.isConfigured()) {
    results.push(...(await webPushProvider.send(webTargets, payload)));
  } else if (webTargets.length) {
    results.push(...webTargets.map((target) => ({ token: target.token, ok: false, error: "WEB_PUSH_NOT_CONFIGURED" })));
  }

  const invalid = results.filter((result) => result.invalid).map((result) => result.token);
  const failed = results.filter((result) => !result.ok && !result.invalid).map((result) => result.token);
  const sent = results.filter((result) => result.ok).length;

  if (invalid.length) {
    await prisma.pushDevice.updateMany({ where: { token: { in: invalid } }, data: { enabled: false, lastFailureAt: new Date() } });
  }
  if (failed.length) {
    await prisma.pushDevice.updateMany({
      where: { token: { in: failed } },
      data: { failureCount: { increment: 1 }, lastFailureAt: new Date() },
    });
  }
  const sentTokens = results.filter((result) => result.ok).map((result) => result.token);
  if (sentTokens.length) {
    await prisma.pushDevice.updateMany({ where: { token: { in: sentTokens } }, data: { lastSeenAt: new Date() } });
  }
  const tickets = results.filter((result): result is PushSendResult & { ticketId: string } => Boolean(result.ok && result.ticketId));
  if (tickets.length) {
    await Promise.all(
      tickets.map((result) =>
        prisma.pushDevice.updateMany({
          where: { token: result.token },
          data: { expoTicketId: result.ticketId, expoTicketAt: new Date() },
        }),
      ),
    );
  }
  return { sent, failed: failed.length + invalid.length, skipped: false };
}

/**
 * Expo returns a ticket when it accepts a push, then a receipt when FCM/APNs
 * reports the result. Receipts are checked after a short delay so invalid
 * registrations are disabled without blocking the original notification.
 */
export async function checkExpoPushReceipts(now = new Date()): Promise<ExpoReceiptResult> {
  const oldest = new Date(now.getTime() - RECEIPT_MAX_AGE_MS);
  const newest = new Date(now.getTime() - RECEIPT_MIN_AGE_MS);

  await prisma.pushDevice.updateMany({
    where: { expoTicketAt: { lt: oldest } },
    data: { expoTicketId: null, expoTicketAt: null },
  });

  const devices = await prisma.pushDevice.findMany({
    where: { expoTicketId: { not: null }, expoTicketAt: { gte: oldest, lte: newest } },
    select: { id: true, expoTicketId: true },
    take: 1000,
  });
  if (devices.length === 0) return { checked: 0, invalid: 0, failed: 0, pending: 0 };

  const ticketIds = [...new Set(devices.map((device) => device.expoTicketId).filter((id): id is string => Boolean(id)))];
  let receipts: Awaited<ReturnType<typeof getExpoPushReceipts>>;
  try {
    receipts = await getExpoPushReceipts(ticketIds);
  } catch {
    return { checked: 0, invalid: 0, failed: 0, pending: devices.length };
  }

  let invalid = 0;
  let failed = 0;
  let pending = 0;
  for (const device of devices) {
    const receipt = device.expoTicketId ? receipts[device.expoTicketId] : undefined;
    if (!receipt) {
      pending += 1;
      continue;
    }
    if (receipt.status === "ok") {
      await prisma.pushDevice.update({ where: { id: device.id }, data: { expoTicketId: null, expoTicketAt: null } });
      continue;
    }
    const isInvalid = receipt.details?.error === "DeviceNotRegistered" || receipt.details?.error === "InvalidCredentials";
    await prisma.pushDevice.update({
      where: { id: device.id },
      data: {
        expoTicketId: null,
        expoTicketAt: null,
        lastFailureAt: now,
        failureCount: { increment: 1 },
        ...(isInvalid ? { enabled: false } : {}),
      },
    });
    if (isInvalid) invalid += 1;
    else failed += 1;
  }
  return { checked: devices.length, invalid, failed, pending };
}
