import { NextResponse } from "next/server";

export async function GET() {
  const publicKey = process.env.WEB_PUSH_VAPID_PUBLIC_KEY ?? null;
  return NextResponse.json(
    { configured: Boolean(publicKey && process.env.WEB_PUSH_VAPID_PRIVATE_KEY), publicKey },
    { headers: { "Cache-Control": "public, max-age=300" } },
  );
}
