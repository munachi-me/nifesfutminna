import { leaveUnit } from "@/modules/membership/membership.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request, context: { params: Promise<{ unitId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { unitId } = await context.params;
  const result = await leaveUnit(session.actor, unitId);
  if (!result.ok) return mobileError(result.reason, 400);
  return mobileJson({ ok: true });
}
