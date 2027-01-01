import { authForCampus } from "@/lib/auth/auth";
import { mobileError, mobileJson } from "@/lib/api/mobile";

const APP_URL = process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => null)) as { token?: string; newPassword?: string } | null;
  const token = body?.token?.trim() ?? "";
  const newPassword = body?.newPassword ?? "";
  if (!token) return mobileError("TOKEN_REQUIRED", 400);
  if (newPassword.length < 10) return mobileError("PASSWORD_TOO_SHORT", 400);
  try {
    await authForCampus("GK").api.resetPassword({
      body: { newPassword, token },
      headers: new Headers({ origin: APP_URL }),
    });
  } catch {
    return mobileError("RESET_FAILED", 400);
  }
  return mobileJson({ ok: true });
}
