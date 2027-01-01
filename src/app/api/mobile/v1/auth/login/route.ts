import { authForCampus } from "@/lib/auth/auth";
import { actorForUserId } from "@/lib/auth/actor";
import { findAccountByIdentifier } from "@/modules/members/member-identity.service";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { mobileError, mobileJson, mobileUserForId } from "@/lib/api/mobile";
import type { MobileLoginResponse } from "@nifes/contracts";

const APP_URL = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

function requestIp(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || request.headers.get("x-real-ip") || "unknown";
}

function authErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object" || !("body" in error)) return undefined;
  return (error as { body?: { code?: string } }).body?.code;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { identifier?: string; password?: string } | null;
  const identifier = body?.identifier?.trim() ?? "";
  const password = body?.password ?? "";
  if (!identifier || !password) return mobileError("INVALID_CREDENTIALS", 401);

  const limit = checkRateLimit({
    key: rateLimitKey("mobile-login", identifier.toLowerCase(), requestIp(request)),
    maxAttempts: 10,
    windowMs: 15 * 60_000,
  });
  if (!limit.allowed) return mobileError("RATE_LIMITED", 429);

  const account = await findAccountByIdentifier(identifier);
  if (!account) return mobileError("INVALID_CREDENTIALS", 401);

  const campusKey = normalizeCampusKey(account.campus?.key) ?? "GK";
  let token: string | null = null;
  try {
    const result = await authForCampus(campusKey).api.signInEmail({
      body: { email: account.email, password },
      headers: new Headers({ origin: APP_URL }),
    });
    token = result.token ?? null;
  } catch (error) {
    if (authErrorCode(error) === "EMAIL_NOT_VERIFIED") {
      return mobileJson({ error: "EMAIL_NOT_VERIFIED", email: account.email }, { status: 403 });
    }
    return mobileError("INVALID_CREDENTIALS", 401);
  }
  if (!token) return mobileError("INVALID_CREDENTIALS", 401);

  const actor = await actorForUserId(account.id, campusKey);
  if (!actor) return mobileError("ACCOUNT_UNAVAILABLE", 403);
  const user = await mobileUserForId(account.id, actor);
  if (!user) return mobileError("ACCOUNT_UNAVAILABLE", 403);

  const response: MobileLoginResponse = {
    token,
    user,
    requiresOnboarding: !user.emailVerified || !user.onboardingCompletedAt || !user.hasPhoto,
  };
  return mobileJson(response);
}
