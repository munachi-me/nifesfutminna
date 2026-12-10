import { NextResponse, type NextRequest } from "next/server";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { submitPrayerRequest } from "@/modules/prayer/prayer.service";

/** Public prayer intake. No account is required. */
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = checkRateLimit({ key: rateLimitKey("prayer-request", ip), maxAttempts: 5, windowMs: 10 * 60_000 });
  if (!limit.allowed) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "Cache-Control": "no-store" } });
  }

  let payload: Record<string, unknown>;
  try {
    payload = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }

  // Honeypot: return the normal success shape without storing anything.
  if (typeof payload.website === "string" && payload.website.trim()) {
    return NextResponse.json({ ok: true }, { status: 201 });
  }

  const result = await submitPrayerRequest({
    campusKey: String(payload.campusKey ?? ""),
    name: typeof payload.name === "string" ? payload.name : undefined,
    email: typeof payload.email === "string" ? payload.email : undefined,
    phone: typeof payload.phone === "string" ? payload.phone : undefined,
    body: String(payload.request ?? ""),
    category: typeof payload.category === "string" ? payload.category : undefined,
    contactConsent: payload.contactConsent === true,
    submissionId: typeof payload.submissionId === "string" ? payload.submissionId : undefined,
  });

  if (!result.ok) {
    return NextResponse.json({ error: result.reason }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ ok: true }, { status: 201, headers: { "Cache-Control": "no-store" } });
}
