import { registerForProgram } from "@/modules/programs/programs.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request, context: { params: Promise<{ programId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { programId } = await context.params;
  const result = await registerForProgram(session.actor, programId);
  if (!result.ok) {
    const status = result.reason === "NOT_ELIGIBLE" ? 403 : result.reason === "CAPACITY_REACHED" ? 409 : 400;
    return mobileError(result.reason, status);
  }
  return mobileJson({ ok: true });
}
