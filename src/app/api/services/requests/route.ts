import { NextResponse, type NextRequest } from "next/server";
import { submitServiceRequest, type ServiceRequestInput } from "@/modules/services/service-requests.service";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";

/** Public intake. No authentication required for external requesters. */
export async function POST(request: NextRequest) {
  const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const limit = checkRateLimit({ key: rateLimitKey("service-request", ip), maxAttempts: 5, windowMs: 10 * 60_000 });
  if (!limit.allowed) return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429 });

  let input: ServiceRequestInput;
  try {
    const body = (await request.json()) as Record<string, unknown>;
    input = {
      serviceTypeId: typeof body.serviceTypeId === "string" ? body.serviceTypeId : undefined,
      serviceName: typeof body.serviceName === "string" ? body.serviceName : undefined,
      campusId: typeof body.campusId === "string" ? body.campusId : undefined,
      requesterName: String(body.requesterName ?? ""),
      requesterEmail: String(body.requesterEmail ?? ""),
      requesterPhone: typeof body.requesterPhone === "string" ? body.requesterPhone : undefined,
      externalOrg: typeof body.externalOrg === "string" ? body.externalOrg : undefined,
      details: String(body.details ?? ""),
      eventDateTime: typeof body.eventDateTime === "string" ? new Date(body.eventDateTime) : null,
    };
  } catch {
    return NextResponse.json({ error: "INVALID_BODY" }, { status: 400 });
  }
  if (input.eventDateTime && Number.isNaN(input.eventDateTime.getTime())) {
    return NextResponse.json({ error: "INVALID_EVENT_DATE" }, { status: 400 });
  }

  const result = await submitServiceRequest(input);
  if (!result.ok) return NextResponse.json({ error: result.reason }, { status: 400 });
  return NextResponse.json({ ok: true, requestId: result.requestId }, { status: 201 });
}
