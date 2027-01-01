import { prisma } from "@/lib/db/client";
import { updateOwnProfile } from "@/modules/members/member.service";
import { isMobileResponse, mobileError, mobileJson, mobileUserForId, requireMobileActor } from "@/lib/api/mobile";

export async function GET(request: Request) {
  const session = await requireMobileActor(request, { requireReady: false });
  if (isMobileResponse(session)) return session;
  const user = await mobileUserForId(session.actor.id, session.actor);
  if (!user) return mobileError("ACCOUNT_UNAVAILABLE", 404);
  return mobileJson({ user, ready: session.ready });
}

export async function PATCH(request: Request) {
  const session = await requireMobileActor(request, { requireReady: false });
  if (isMobileResponse(session)) return session;
  const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body) return mobileError("INVALID_BODY", 400);

  const result = await updateOwnProfile(session.actor, {
    name: typeof body.name === "string" ? body.name : undefined,
    phone: typeof body.phone === "string" ? body.phone : undefined,
    location: typeof body.location === "string" ? body.location : undefined,
    department: typeof body.department === "string" ? body.department : undefined,
    academicLevel: typeof body.academicLevel === "string" ? body.academicLevel : undefined,
    birthdayDay: typeof body.birthdayDay === "number" || typeof body.birthdayDay === "string" ? body.birthdayDay : undefined,
    birthdayMonth: typeof body.birthdayMonth === "number" || typeof body.birthdayMonth === "string" ? body.birthdayMonth : undefined,
    birthdayVisible: typeof body.birthdayVisible === "boolean" ? body.birthdayVisible : undefined,
    birthdayPublic: typeof body.birthdayPublic === "boolean" ? body.birthdayPublic : undefined,
  });
  if (!result.ok) return mobileError(result.reason, 400);

  const actor = await prisma.user.findUnique({ where: { id: session.actor.id }, select: { id: true } });
  if (!actor) return mobileError("ACCOUNT_UNAVAILABLE", 404);
  const user = await mobileUserForId(session.actor.id, session.actor);
  return mobileJson({ user });
}
