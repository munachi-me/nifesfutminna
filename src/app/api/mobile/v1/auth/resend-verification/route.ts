import { authForCampus } from "@/lib/auth/auth";
import { findAccountByEmail } from "@/modules/registration/registration.service";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { mobileError, mobileJson } from "@/lib/api/mobile";

const APP_URL = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { email?: string } | null;
  const email = body?.email?.trim().toLowerCase() ?? "";
  if (!email) return mobileError("EMAIL_REQUIRED", 400);
  const limit = checkRateLimit({ key: rateLimitKey("mobile-resend", email), maxAttempts: 3, windowMs: 10 * 60_000 });
  if (!limit.allowed) return mobileError("RATE_LIMITED", 429);

  const account = await findAccountByEmail(email);
  if (account && !account.emailVerified) {
    await authForCampus(normalizeCampusKey(account.campus?.key) ?? "GK").api
      .sendVerificationOTP({ body: { email, type: "email-verification" }, headers: new Headers({ origin: APP_URL }) })
      .catch(() => undefined);
  }
  return mobileJson({ ok: true, email });
}
