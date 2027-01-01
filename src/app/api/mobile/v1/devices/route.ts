import { prisma } from "@/lib/db/client";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";
import { isExpoPushToken } from "@/modules/notifications/push-token";
import type { MobilePlatform } from "@nifes/contracts";

const PLATFORMS = new Set<MobilePlatform>(["ANDROID", "IOS", "WEB"]);

export async function POST(request: Request) {
  const session = await requireMobileActor(request, { requireReady: false });
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as
    | {
        kind?: "EXPO" | "WEB";
        platform?: MobilePlatform;
        token?: string;
        endpoint?: string;
        p256dh?: string;
        auth?: string;
        deviceName?: string;
        appVersion?: string;
      }
    | null;
  const token = body?.token?.trim();
  const platform = body?.platform && PLATFORMS.has(body.platform) ? body.platform : null;
  if (!token || !platform) return mobileError("INVALID_DEVICE", 400);
  const kind = body?.kind === "WEB" ? "WEB" : "EXPO";
  if (kind === "EXPO" && (platform === "WEB" || !isExpoPushToken(token))) {
    return mobileError("INVALID_EXPO_TOKEN", 400);
  }
  if (kind === "WEB" && (platform !== "WEB" || !body?.endpoint || !body.p256dh || !body.auth)) {
    return mobileError("INVALID_SUBSCRIPTION", 400);
  }
  if (kind === "WEB" && !/^https:\/\//.test(body?.endpoint ?? "")) {
    return mobileError("INVALID_SUBSCRIPTION", 400);
  }

  const device = await prisma.pushDevice.upsert({
    where: { token },
    update: {
      userId: session.actor.id,
      kind,
      platform,
      endpoint: body?.endpoint ?? null,
      p256dh: body?.p256dh ?? null,
      auth: body?.auth ?? null,
      deviceName: body?.deviceName?.slice(0, 120) ?? null,
      appVersion: body?.appVersion?.slice(0, 40) ?? null,
      userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      enabled: true,
      failureCount: 0,
      lastFailureAt: null,
      lastSeenAt: new Date(),
    },
    create: {
      userId: session.actor.id,
      kind,
      platform,
      token,
      endpoint: body?.endpoint ?? null,
      p256dh: body?.p256dh ?? null,
      auth: body?.auth ?? null,
      deviceName: body?.deviceName?.slice(0, 120) ?? null,
      appVersion: body?.appVersion?.slice(0, 40) ?? null,
      userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
    },
  });
  return mobileJson({ device: { id: device.id, platform: device.platform, enabled: device.enabled } }, { status: 201 });
}

export async function DELETE(request: Request) {
  const session = await requireMobileActor(request, { requireReady: false });
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as { token?: string } | null;
  const token = body?.token?.trim();
  if (!token) return mobileError("TOKEN_REQUIRED", 400);
  const result = await prisma.pushDevice.updateMany({
    where: { token, userId: session.actor.id },
    data: { enabled: false },
  });
  return mobileJson({ ok: true, updated: result.count });
}
