import { prisma } from "@/lib/db/client";
import { expoPushProvider } from "../providers/expo-push.provider";
import { webPushProvider } from "../providers/web-push.provider";
import type { PushPayload, PushSendResult, PushTarget } from "../types/push";

export interface PushDeliveryResult {
  sent: number;
  failed: number;
  skipped: boolean;
}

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
  if (sent) {
    await prisma.pushDevice.updateMany({ where: { token: { in: results.filter((r) => r.ok).map((r) => r.token) } }, data: { lastSeenAt: new Date() } });
  }
  return { sent, failed: failed.length + invalid.length, skipped: false };
}
