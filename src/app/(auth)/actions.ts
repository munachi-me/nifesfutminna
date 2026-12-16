"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authForCampus } from "@/lib/auth/auth";
import { getAnyAuthSession } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { clearActiveCampus, runWithCampus, setActiveCampus } from "@/lib/db/campus-context";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { findAccountByEmail } from "@/modules/registration/registration.service";
import { findAccountByIdentifier } from "@/modules/members/member-identity.service";
import { validateUsername } from "@/modules/registration/username";
import { isUsernameTaken } from "@/modules/registration/username.server";
import { clearAdminContext } from "@/lib/auth/admin-context";
import { checkRateLimit, rateLimitKey } from "@/lib/security/rate-limit";
import { sendVerifiedWelcome } from "@/modules/notifications/services/notification.service";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

function authErrorCode(error: unknown): string | undefined {
  if (!error || typeof error !== "object" || !("body" in error)) return undefined;
  return (error as { body?: { code?: string } }).body?.code;
}

async function requestKey(prefix: string, email: string): Promise<string> {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim();
  return rateLimitKey(prefix, email, forwarded || requestHeaders.get("x-real-ip") || "unknown");
}

async function campusForEmail(email: string): Promise<CampusKey | null> {
  // Case-insensitive so a legacy mixed-case row still resolves the right
  // campus at sign-in.
  const user = await findAccountByEmail(email);
  return normalizeCampusKey(user?.campus?.key);
}

async function sendVerificationCode(email: string): Promise<void> {
  await authForCampus("GK").api
    .sendVerificationOTP({
      body: { email, type: "email-verification" },
      headers: await headers(),
    })
    .catch(() => undefined);
}

export async function registerAction(form: FormData) {
  const existingSession = await getAnyAuthSession();
  if (existingSession) redirect("/register?error=ALREADY_SIGNED_IN");

  const name = value(form, "name");
  const email = value(form, "email").toLowerCase();
  const usernameValue = validateUsername(value(form, "username"));
  const password = value(form, "password");
  const fail = (code: string): never => redirect(`/register?error=${encodeURIComponent(code)}`);

  if (!name || !email || !password) fail("REQUIRED_FIELDS");
  if (password.length < 10) fail("PASSWORD_TOO_SHORT");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("INVALID_EMAIL");
  if (!usernameValue.ok) {
    const code =
      usernameValue.reason === "TOO_SHORT"
        ? "USERNAME_TOO_SHORT"
        : usernameValue.reason === "TOO_LONG"
          ? "USERNAME_TOO_LONG"
          : usernameValue.reason === "INVALID_CHARACTERS"
            ? "USERNAME_INVALID"
            : "USERNAME_REQUIRED";
    return fail(code);
  }

  const registerLimit = checkRateLimit({
    key: await requestKey("register", email),
    maxAttempts: 5,
    windowMs: 15 * 60_000,
  });
  if (!registerLimit.allowed) return fail("RATE_LIMITED");

  // Normalized uniqueness: legacy mixed-case emails and usernames cannot be
  // used to create a second identity.
  if (await findAccountByEmail(email)) return fail("EMAIL_EXISTS");
  if (await isUsernameTaken(usernameValue.normalized)) return fail("USERNAME_TAKEN");

  const requestHeaders = await headers();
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
      headers: requestHeaders,
    });
    userId = result.user?.id ?? null;
  } catch {
    if (await isUsernameTaken(usernameValue.normalized)) return fail("USERNAME_TAKEN");
    if (await findAccountByEmail(email)) return fail("EMAIL_EXISTS");
    return fail("REGISTRATION_FAILED");
  }
  if (!userId) return fail("REGISTRATION_FAILED");

  const storedUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerified: true },
  });
  if (!storedUser || storedUser.id !== userId) return fail("REGISTRATION_FAILED");

  const memberRole = await prisma.role.findUnique({ where: { key: "MEMBER" }, select: { id: true } });
  if (memberRole) {
    await prisma.roleAssignment.upsert({
      where: { id: `member-${userId}` },
      update: {},
      create: {
        id: `member-${userId}`,
        userId,
        roleId: memberRole.id,
        scopeType: "CAMPUS",
        campusId: null,
      },
    });
  }

  await sendVerificationCode(email);
  redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
}

export async function loginAction(form: FormData) {
  const identifier = value(form, "identifier");
  const password = value(form, "password");
  const fail = (code: string): never => redirect(`/login?error=${encodeURIComponent(code)}`);
  if (!identifier || !password) return fail("INVALID_CREDENTIALS");

  const loginLimit = checkRateLimit({
    key: await requestKey("login", identifier.toLowerCase()),
    maxAttempts: 10,
    windowMs: 15 * 60_000,
  });
  if (!loginLimit.allowed) return fail("RATE_LIMITED");

  const account = await findAccountByIdentifier(identifier);
  if (!account) return fail("INVALID_CREDENTIALS");

  const campusKey = normalizeCampusKey(account.campus?.key) ?? "GK";
  try {
    await authForCampus(campusKey).api.signInEmail({
      body: { email: account.email, password },
      headers: await headers(),
    });
  } catch (error) {
    if (authErrorCode(error) === "EMAIL_NOT_VERIFIED") {
      await sendVerificationCode(account.email);
      redirect(`/verify-email?email=${encodeURIComponent(account.email)}&sent=1`);
    }
    return fail("INVALID_CREDENTIALS");
  }

  await setActiveCampus(campusKey);
  await clearAdminContext();
  redirect(account.onboardingCompletedAt ? "/dashboard?welcome=1" : "/onboarding");
}

export async function logoutAction() {
  await clearActiveCampus();
  await clearAdminContext();
  try {
    await authForCampus("GK").api.signOut({ headers: await headers() });
  } catch {
    // The session may already have expired.
  }
  redirect("/login?loggedout=1");
}

export async function forgotPasswordAction(form: FormData) {
  const email = value(form, "email").toLowerCase();
  if (!email) redirect("/forgot-password?error=EMAIL_REQUIRED");
  const campusKey = (await campusForEmail(email)) ?? "GK";
  try {
    await runWithCampus(campusKey, async () =>
      authForCampus(campusKey).api.requestPasswordReset({
        body: { email, redirectTo: "/reset-password" },
        headers: await headers(),
      }),
    );
  } catch {
    // Do not reveal whether an account exists.
  }
  redirect("/forgot-password?sent=1");
}

export async function verifyEmailAction(form: FormData) {
  const email = value(form, "email").toLowerCase();
  const otp = value(form, "otp").replace(/\s+/g, "");
  if (!email) redirect("/verify-email?error=EMAIL_REQUIRED");
  if (!/^\d{6}$/.test(otp)) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&error=INVALID_CODE`);
  }

  const limit = checkRateLimit({
    key: await requestKey("verify-email", email),
    maxAttempts: 10,
    windowMs: 15 * 60_000,
  });
  if (!limit.allowed) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&error=RATE_LIMITED`);
  }

  const account = await findAccountByEmail(email);
  if (!account) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&error=INVALID_CODE`);
  }
  const campusKey = normalizeCampusKey(account.campus?.key) ?? "GK";

  try {
    await authForCampus(campusKey).api.verifyEmailOTP({
      body: { email, otp },
      headers: await headers(),
    });
  } catch (error) {
    const code = authErrorCode(error);
    const reason =
      code === "OTP_EXPIRED"
        ? "CODE_EXPIRED"
        : code === "TOO_MANY_ATTEMPTS"
          ? "TOO_MANY_ATTEMPTS"
          : "INVALID_CODE";
    redirect(`/verify-email?email=${encodeURIComponent(email)}&error=${reason}`);
  }

  const verified = await runWithCampus(campusKey, async () => {
    const user = await prisma.user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true, onboardingCompletedAt: true },
    });
    if (user?.emailVerified) {
      await sendVerifiedWelcome({ userId: user.id }).catch(() => undefined);
    }
    return user;
  });

  await setActiveCampus(campusKey);
  await clearAdminContext();
  redirect(verified?.onboardingCompletedAt ? "/dashboard?verified=1" : "/onboarding?verified=1");
}

export async function resendVerificationAction(form: FormData) {
  const email = value(form, "email").toLowerCase();
  if (!email) redirect("/verify-email?error=EMAIL_REQUIRED");

  const limit = checkRateLimit({
    key: await requestKey("resend-verification", email),
    maxAttempts: 3,
    windowMs: 10 * 60_000,
  });
  if (!limit.allowed) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&error=RATE_LIMITED`);
  }

  const account = await findAccountByEmail(email);
  if (!account) redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
  if (account.emailVerified) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&already=1`);
  }
  await authForCampus(normalizeCampusKey(account.campus?.key) ?? "GK").api
    .sendVerificationOTP({
      body: { email, type: "email-verification" },
      headers: await headers(),
    })
    .catch(() => undefined);
  redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
}

export async function resetPasswordAction(form: FormData) {
  const password = value(form, "password");
  const token = value(form, "token");
  if (password.length < 10) redirect(`/reset-password?token=${encodeURIComponent(token)}&error=PASSWORD_TOO_SHORT`);

  try {
    await authForCampus("GK").api.resetPassword({
      body: { newPassword: password, token },
      headers: await headers(),
    });
  } catch {
    redirect(`/reset-password?token=${encodeURIComponent(token)}&error=RESET_FAILED`);
  }
  redirect("/login?reset=1");
}
