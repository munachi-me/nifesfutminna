import { withdrawUnitApplication } from "@/modules/membership/membership.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request, context: { params: Promise<{ applicationId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { applicationId } = await context.params;
  const result = await withdrawUnitApplication(session.actor, applicationId);
  if (!result.ok) return mobileError(result.reason, result.reason === "NOT_FOUND" ? 404 : 400);
  return mobileJson({ ok: true });
}
