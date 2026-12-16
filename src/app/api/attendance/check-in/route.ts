import { NextResponse, type NextRequest } from "next/server";
import { getCurrentActor, getMemberPortalAccess } from "@/lib/auth/server";
import { checkInByToken } from "@/modules/attendance/attendance.service";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";

export async function POST(request: NextRequest) {
  const actor = await getCurrentActor();
  if (!actor) return NextResponse.json({ error: "UNAUTHENTICATED" }, { status: 401 });
  if (actor.status !== "ACTIVE") return NextResponse.json({ error: "INACTIVE_ACCOUNT" }, { status: 403 });
  const access = await getMemberPortalAccess(actor.id);
  if (!access?.emailVerified) return NextResponse.json({ error: "EMAIL_VERIFICATION_REQUIRED" }, { status: 403 });
  if (!access.onboardingCompletedAt) return NextResponse.json({ error: "ONBOARDING_REQUIRED" }, { status: 403 });

  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = checkRateLimit({ key: rateLimitKey("checkin", actor.id, ip), maxAttempts: 20, windowMs: 60_000 });
  if (!limit.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });

  let token = "";
  try {
    const body = (await request.json()) as { token?: string };
    token = String(body.token ?? "");
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }
  if (!token) return NextResponse.json({ error: "TOKEN_REQUIRED" }, { status: 400 });

  const result = await checkInByToken({
    actor,
    token,
    ip,
    userAgent: request.headers.get("user-agent"),
  });
  if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 400 });
  return NextResponse.json({ ok: true, recordId: result.recordId });
}
