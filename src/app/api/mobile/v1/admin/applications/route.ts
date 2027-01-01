import { decideFamilyApplication, decideUnitApplication } from "@/modules/membership/membership.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as
    | { type?: "UNIT" | "FAMILY"; applicationId?: string; decision?: "APPROVED" | "REJECTED"; reason?: string }
    | null;
  if (!body?.applicationId) return mobileError("APPLICATION_REQUIRED", 400);
  if (body.decision !== "APPROVED" && body.decision !== "REJECTED") return mobileError("INVALID_DECISION", 400);

  const result = body.type === "FAMILY"
    ? await decideFamilyApplication({ actor: session.actor, applicationId: body.applicationId, decision: body.decision, reason: body.reason })
    : body.type === "UNIT"
      ? await decideUnitApplication({ actor: session.actor, applicationId: body.applicationId, decision: body.decision, reason: body.reason })
      : { ok: false as const, reason: "INVALID_TYPE" };
  if (!result.ok) {
    const status = result.reason === "FORBIDDEN" ? 403 : result.reason === "NOT_FOUND" ? 404 : 400;
    return mobileError(result.reason, status);
  }
  return mobileJson({ ok: true });
}
