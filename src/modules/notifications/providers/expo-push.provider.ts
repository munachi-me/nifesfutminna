import type { PushPayload, PushProvider, PushSendResult, PushTarget } from "../types/push";

const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
const BATCH_SIZE = 100;

interface ExpoTicket {
  status?: "ok" | "error";
  id?: string;
  message?: string;
  details?: { error?: string };
}

/**
 * Expo Push Service routes to FCM/APNs using the app's EAS credentials. It is
 * free for normal volumes and needs no server key; an optional access token
 * enables Expo's enhanced push security.
 */
export const expoPushProvider: PushProvider = {
  name: "expo",
  isConfigured() {
    return true;
  },
  async send(targets: PushTarget[], payload: PushPayload): Promise<PushSendResult[]> {
    const results: PushSendResult[] = [];
    for (let offset = 0; offset < targets.length; offset += BATCH_SIZE) {
      const batch = targets.slice(offset, offset + BATCH_SIZE);
      const messages = batch.map((target) => ({
        to: target.token,
        title: payload.title,
        body: payload.body,
        sound: "default",
        priority: "high",
        channelId: "default",
        data: {
          url: payload.url ?? "/notifications",
          notificationId: payload.notificationId ?? null,
          category: payload.category ?? null,
        },
      }));
      try {
        const response = await fetch(EXPO_PUSH_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json",
            ...(process.env.EXPO_ACCESS_TOKEN ? { Authorization: `Bearer ${process.env.EXPO_ACCESS_TOKEN}` } : {}),
          },
          body: JSON.stringify(messages),
          signal: AbortSignal.timeout(10_000),
        });
        if (!response.ok) {
          results.push(...batch.map((target) => ({ token: target.token, ok: false, error: `HTTP_${response.status}` })));
          continue;
        }
        const body = (await response.json().catch(() => null)) as { data?: ExpoTicket[] } | null;
        batch.forEach((target, index) => {
          const ticket = body?.data?.[index];
          if (ticket?.status === "ok") {
            results.push({ token: target.token, ok: true });
            return;
          }
          const invalid = ticket?.details?.error === "DeviceNotRegistered" || ticket?.details?.error === "InvalidCredentials";
          results.push({ token: target.token, ok: false, invalid, error: ticket?.details?.error ?? ticket?.message ?? "EXPO_PUSH_FAILED" });
        });
      } catch (error) {
        const message = error instanceof Error ? error.name : "EXPO_PUSH_FAILED";
        results.push(...batch.map((target) => ({ token: target.token, ok: false, error: message })));
      }
    }
    return results;
  },
};
