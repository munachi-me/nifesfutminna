import type { PushPayload, PushProvider, PushSendResult, PushTarget } from "../types/push";

function vapid() {
  const publicKey = process.env.WEB_PUSH_VAPID_PUBLIC_KEY;
  const privateKey = process.env.WEB_PUSH_VAPID_PRIVATE_KEY;
  const subject = process.env.WEB_PUSH_VAPID_SUBJECT ?? process.env.EMAIL_FROM ?? "mailto:nifesfutminna25@gmail.com";
  return publicKey && privateKey ? { publicKey, privateKey, subject } : null;
}

export const webPushProvider: PushProvider = {
  name: "web-push",
  isConfigured() {
    return Boolean(vapid());
  },
  async send(targets: PushTarget[], payload: PushPayload): Promise<PushSendResult[]> {
    const keys = vapid();
    if (!keys) return targets.map((target) => ({ token: target.token, ok: false, error: "WEB_PUSH_NOT_CONFIGURED" }));
    const webpush = await import("web-push");
    webpush.setVapidDetails(keys.subject, keys.publicKey, keys.privateKey);

    return Promise.all(
      targets.map(async (target) => {
        if (!target.endpoint || !target.p256dh || !target.auth) {
          return { token: target.token, ok: false, invalid: true, error: "INVALID_SUBSCRIPTION" };
        }
        try {
          await webpush.sendNotification(
            { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
            JSON.stringify({ title: payload.title, body: payload.body, url: payload.url ?? "/notifications", notificationId: payload.notificationId ?? null }),
            { TTL: 86_400, urgency: "normal" },
          );
          return { token: target.token, ok: true };
        } catch (error) {
          const statusCode = typeof error === "object" && error !== null && "statusCode" in error
            ? Number((error as { statusCode?: unknown }).statusCode)
            : 0;
          return {
            token: target.token,
            ok: false,
            invalid: statusCode === 404 || statusCode === 410,
            error: statusCode ? `HTTP_${statusCode}` : "WEB_PUSH_FAILED",
          };
        }
      }),
    );
  },
};
