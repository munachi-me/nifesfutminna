import { joinDcgGroup } from "@/modules/dcg/dcg.service";
import { isMobileResponse, mobileError, mobileJson, requireMobileActor } from "@/lib/api/mobile";

export async function POST(request: Request, context: { params: Promise<{ groupId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { groupId } = await context.params;
  const body = (await request.json().catch(() => null)) as { note?: string } | null;
  const result = await joinDcgGroup(session.actor, groupId);
  void body;
  if (!result.ok) return mobileError(result.reason, result.reason === "CAMPUS_MISMATCH" || result.reason === "GENDER_MISMATCH" ? 403 : 400);
  return mobileJson({ ok: true }, { status: 201 });
}
