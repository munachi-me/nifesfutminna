import { NextResponse } from "next/server";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";

interface SubscriptionBody {
  subscription?: {
    endpoint?: string;
    keys?: { p256dh?: string; auth?: string };
  };
  deviceName?: string;
}

export async function POST(request: Request) {
  const actor = await getCurrentActor();
  if (!actor) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as SubscriptionBody | null;
  const endpoint = body?.subscription?.endpoint;
  const p256dh = body?.subscription?.keys?.p256dh;
  const auth = body?.subscription?.keys?.auth;
  if (!endpoint || !p256dh || !auth) return NextResponse.json({ error: "INVALID_SUBSCRIPTION" }, { status: 400 });

  const device = await prisma.pushDevice.upsert({
    where: { token: endpoint },
    update: {
      userId: actor.id,
      kind: "WEB",
      platform: "WEB",
      endpoint,
      p256dh,
      auth,
      deviceName: body?.deviceName?.slice(0, 120) ?? null,
      userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
      enabled: true,
      failureCount: 0,
      lastFailureAt: null,
      lastSeenAt: new Date(),
    },
    create: {
      userId: actor.id,
      kind: "WEB",
      platform: "WEB",
      token: endpoint,
      endpoint,
      p256dh,
      auth,
      deviceName: body?.deviceName?.slice(0, 120) ?? null,
      userAgent: request.headers.get("user-agent")?.slice(0, 300) ?? null,
    },
  });
  return NextResponse.json({ ok: true, deviceId: device.id }, { headers: { "Cache-Control": "no-store" } });
}

export async function DELETE(request: Request) {
  const actor = await getCurrentActor();
  if (!actor) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  const body = (await request.json().catch(() => null)) as { endpoint?: string } | null;
  if (!body?.endpoint) return NextResponse.json({ error: "ENDPOINT_REQUIRED" }, { status: 400 });
  await prisma.pushDevice.updateMany({
    where: { token: body.endpoint, userId: actor.id },
    data: { enabled: false },
  });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
}
