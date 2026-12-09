import { NextResponse } from "next/server";
import { getActiveAuthSession } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const active = await getActiveAuthSession();
  return NextResponse.json(
    { userId: active?.session.user.id ?? null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
