import { getDirectoryMember } from "@/modules/members/member-directory.service";
import {
  isMobileResponse,
  mapDirectoryMember,
  mobileError,
  mobileJson,
  requireMobileActor,
} from "@/lib/api/mobile";

export async function GET(request: Request, context: { params: Promise<{ memberId: string }> }) {
  const session = await requireMobileActor(request);
  if (isMobileResponse(session)) return session;
  const { memberId } = await context.params;
  const member = await getDirectoryMember(memberId);
  if (!member) return mobileError("MEMBER_NOT_FOUND", 404);
  return mobileJson({ member: mapDirectoryMember(member) });
}
