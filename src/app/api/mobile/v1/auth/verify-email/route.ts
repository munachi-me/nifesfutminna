import { authForCampus } from "@/lib/auth/auth";
import { findAccountByEmail } from "@/modules/registration/registration.service";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { mobileError, mobileJson } from "@/lib/api/mobile";
import { sendVerifiedWelcome } from "@/modules/notifications/services/notification.service";

const APP_URL = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

function authErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object" || !("body" in error)) return undefined;
  return (error as { body?: { code?: string } }).body?.code;
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string; otp?: string } | null;
  const email = body?.email?.trim().toLowerCase() ?? "";
  const otp = body?.otp?.replace(/\s+/g, "") ?? "";
  if (!email) return mobileError("EMAIL_REQUIRED", 400);
  if (!/^\d{6}$/.test(otp)) return mobileError("INVALID_CODE", 400);

  const limit = checkRateLimit({ key: rateLimitKey("mobile-verify", email), maxAttempts: 10, windowMs: 15 * 60_000 });
  if (!limit.allowed) return mobileError("RATE_LIMITED", 429);

  const account = await findAccountByEmail(email);
  if (!account) return mobileError("INVALID_CODE", 400);
  const campusKey = normalizeCampusKey(account.campus?.key) ?? "GK";
  try {
    await authForCampus(campusKey).api.verifyEmailOTP({
      body: { email, otp },
      headers: new Headers({ origin: APP_URL }),
    });
  } catch (error) {
    const code = authErrorCode(error);
    return mobileError(code === "OTP_EXPIRED" ? "CODE_EXPIRED" : code === "TOO_MANY_ATTEMPTS" ? "TOO_MANY_ATTEMPTS" : "INVALID_CODE", 400);
  }

  await sendVerifiedWelcome({ userId: account.id }).catch(() => undefined);
  return mobileJson({ ok: true, email });
}
