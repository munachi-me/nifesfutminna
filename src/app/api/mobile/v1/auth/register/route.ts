import { authForCampus } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/client";
import { findAccountByEmail } from "@/modules/registration/registration.service";
import { validateUsername } from "@/modules/registration/username";
import { isUsernameTaken } from "@/modules/registration/username.server";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { mobileError, mobileJson } from "@/lib/api/mobile";
import type { MobileRegisterResponse } from "@nifes/contracts";

const APP_URL = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

function requestIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as
    | { name?: string; email?: string; username?: string; password?: string }
    | null;
  const name = body?.name?.trim() ?? "";
  const email = body?.email?.trim().toLowerCase() ?? "";
  const password = body?.password ?? "";
  const usernameValue = validateUsername(body?.username);

  if (!name || !email || !password) return mobileError("REQUIRED_FIELDS", 400);
  if (password.length < 10) return mobileError("PASSWORD_TOO_SHORT", 400);
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return mobileError("INVALID_EMAIL", 400);
  if (!usernameValue.ok) {
    const reason = usernameValue.reason === "TOO_SHORT" ? "USERNAME_TOO_SHORT" : usernameValue.reason === "TOO_LONG" ? "USERNAME_TOO_LONG" : "USERNAME_INVALID";
    return mobileError(reason, 400);
  }

  const limit = checkRateLimit({
    key: rateLimitKey("mobile-register", email, requestIp(request)),
    maxAttempts: 5,
    windowMs: 15 * 60_000,
  });
  if (!limit.allowed) return mobileError("RATE_LIMITED", 429);
  if (await findAccountByEmail(email)) return mobileError("EMAIL_EXISTS", 409);
  if (await isUsernameTaken(usernameValue.normalized)) return mobileError("USERNAME_TAKEN", 409);

  let userId: string | null = null;
  try {
    const result = await authForCampus("GK").api.signUpEmail({
      body: {
        name,
        email,
        password,
        username: usernameValue.username,
        usernameNormalized: usernameValue.normalized,
      },
      headers: new Headers({ origin: APP_URL }),
    });
    userId = result.user?.id ?? null;
  } catch {
    if (await isUsernameTaken(usernameValue.normalized)) return mobileError("USERNAME_TAKEN", 409);
    if (await findAccountByEmail(email)) return mobileError("EMAIL_EXISTS", 409);
    return mobileError("REGISTRATION_FAILED", 400);
  }
  if (!userId) return mobileError("REGISTRATION_FAILED", 400);

  const memberRole = await prisma.role.findUnique({ where: { key: "MEMBER" }, select: { id: true } });
  if (memberRole) {
    await prisma.roleAssignment.upsert({
      where: { id: `member-${userId}` },
      update: {},
      create: { id: `member-${userId}`, userId, roleId: memberRole.id, scopeType: "CAMPUS", campusId: null },
    });
  }

  await authForCampus("GK").api
    .sendVerificationOTP({ body: { email, type: "email-verification" }, headers: new Headers({ origin: APP_URL }) })
    .catch(() => undefined);

  const response: MobileRegisterResponse = { ok: true, email, requiresVerification: true };
  return mobileJson(response, { status: 201 });
}
