import { applyToUnit } from "@/modules/membership/membership.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request, context: { params: Promise<{ unitId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { unitId } = await context.params;
  const body = (await request.json().catch(() => null)) as { note?: string } | null;
  const result = await applyToUnit(session.actor, unitId, body?.note);
  if (!result.ok) return mobileError(result.reason, result.reason === "CAMPUS_MISMATCH" ? 403 : 400);
  return mobileJson({ ok: true, applicationId: result.applicationId }, { status: 201 });
}
