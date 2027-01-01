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
  const limit = checkRateLimit({ key: rateLimitKey("mobile-forgot", email), maxAttempts: 5, windowMs: 15 * 60_000 });
  if (!limit.allowed) return mobileError("RATE_LIMITED", 429);

  const account = await findAccountByEmail(email);
  if (account) {
    await authForCampus(normalizeCampusKey(account.campus?.key) ?? "GK").api
      .requestPasswordReset({
        body: { email, redirectTo: `${APP_URL}/reset-password` },
        headers: new Headers({ origin: APP_URL }),
      })
      .catch(() => undefined);
  }
  return mobileJson({ ok: true });
}
