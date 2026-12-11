"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authForCampus } from "@/lib/auth/auth";
import { getAnyAuthSession } from "@/lib/auth/server";
import { bossoPrisma, getCampusPrisma, gkPrisma } from "@/lib/db/client";
import { clearActiveCampus, getActiveCampusKeyOrNull, runWithCampus, setActiveCampus } from "@/lib/db/campus-context";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { completeRegistration, normalizeAcademicLevel, normalizeGender } from "@/modules/registration/registration.service";
import { parseBirthdayInput } from "@/modules/birthdays/birthday.rules";
import { uploadFile, validateUpload } from "@/modules/files/files.service";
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
  const normalized = email.trim().toLowerCase();
  if (!normalized) return null;
  const [gkUser, bossoUser] = await Promise.all([
    gkPrisma.user.findUnique({
      where: { email: normalized },
      select: { id: true, campus: { select: { key: true } } },
    }),
    bossoPrisma.user.findUnique({
      where: { email: normalized },
      select: { id: true, campus: { select: { key: true } } },
    }),
  ]);
  const gkKey = normalizeCampusKey(gkUser?.campus?.key);
  const bossoKey = normalizeCampusKey(bossoUser?.campus?.key);
  if (gkUser && bossoUser && gkUser.id !== bossoUser.id) {
    return (await getActiveCampusKeyOrNull()) ?? gkKey ?? bossoKey;
  }
  return gkKey ?? bossoKey;
}
export async function registerAction(form: FormData) {
  const existingSession = await getAnyAuthSession();
  if (existingSession) redirect("/register?error=ALREADY_SIGNED_IN");

  const name = value(form, "name");
  const email = value(form, "email").toLowerCase();
  const password = value(form, "password");
  const phone = value(form, "phone");
  const gender = normalizeGender(value(form, "gender"));
  const campusKey = normalizeCampusKey(value(form, "campus"));
  const academicLevel = normalizeAcademicLevel(value(form, "level"));
  const department = value(form, "department");
  const location = value(form, "location");
  const matricNumber = value(form, "matricNumber") || null;
  const birthday = parseBirthdayInput(value(form, "birthdayDay"), value(form, "birthdayMonth"));
  const photo = form.get("photo");

  const fail = (code: string): never => redirect(`/register?error=${encodeURIComponent(code)}`);

  if (!name || !email || !password) fail("REQUIRED_FIELDS");
  if (password.length < 10) fail("PASSWORD_TOO_SHORT");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("INVALID_EMAIL");
  if (!gender) fail("GENDER_REQUIRED");
  if (!academicLevel) fail("LEVEL_REQUIRED");
  if (!phone || !department || !location) fail("REQUIRED_FIELDS");
  const birthdayValue = birthday.ok ? birthday.birthday : null;
  if (!birthdayValue) return fail(birthday.ok ? "BIRTHDAY_REQUIRED" : "BIRTHDAY_INVALID");
  if (!campusKey) return fail("CAMPUS_REQUIRED");
  if (!(photo instanceof File) || photo.size === 0) return fail("PHOTO_REQUIRED");
  const photoValidation = validateUpload(photo.type, photo.size);
  if (!photoValidation.ok) return fail("PHOTO_INVALID");

  const existingCampus = await campusForEmail(email);
  if (existingCampus) return fail("REGISTRATION_FAILED");

  return runWithCampus(campusKey, async () => {
    const db = getCampusPrisma(campusKey);
    const campus = await db.campus.findUnique({ where: { key: campusKey } });
    if (!campus) return fail("CAMPUS_REQUIRED");

    const requestHeaders = await headers();
    let userId: string | null = null;
    try {
      const result = await authForCampus(campusKey).api.signUpEmail({
        body: {
          name,
          email,
          password,
          phone,
          gender,
          campusId: campus!.id,
          academicLevel,
          department,
          location,
          matricNumber,
          birthdayDay: birthdayValue.day,
          birthdayMonth: birthdayValue.month,
        },
        headers: requestHeaders,
      });
      userId = result.user?.id ?? null;
    } catch {
      fail("REGISTRATION_FAILED");
    }
    if (!userId) return fail("REGISTRATION_FAILED");

    const storedUser = await db.user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true },
    });
    if (!storedUser) return fail("REGISTRATION_FAILED");

    // Better Auth returns a synthetic user for an existing address when email
    // verification is required. Do not run completion for that synthetic id.
    if (storedUser!.id !== userId) {
      if (!storedUser!.emailVerified) {
        await authForCampus(campusKey).api
          .sendVerificationOTP({
            body: { email, type: "email-verification" },
            headers: requestHeaders,
          })
          .catch(() => undefined);
      }
      redirect(`/verify-email?email=${encodeURIComponent(email)}&existing=1`);
    }
    userId = storedUser!.id;
    const registeredUserId = userId;

    await completeRegistration({
      userId,
      name,
      email,
      campusKey,
      gender,
      phone,
      department,
      academicLevel,
      location,
      matricNumber,
      birthdayDay: birthdayValue.day,
      birthdayMonth: birthdayValue.month,
    });

    // The profile picture is required. If storage is temporarily unavailable,
    // verification still succeeds and the member is sent to /complete-profile.
    try {
      const uploaded = await uploadFile({
        actor: { id: registeredUserId, status: "ACTIVE", campusKey, assignments: [] },
        name: photo.name,
        mimeType: photo.type,
        content: Buffer.from(await photo.arrayBuffer()),
        category: "PROFILE_PHOTO",
        visibility: "PRIVATE",
        personal: true,
      });
      await db.user.update({ where: { id: registeredUserId }, data: { photoFileId: uploaded.id } });
    } catch {
      await setActiveCampus(campusKey);
      redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1&photoPending=1`);
    }

    await setActiveCampus(campusKey);
    redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
  });
}

export async function loginAction(form: FormData) {
  const email = value(form, "email").toLowerCase();
  const password = value(form, "password");
  const campusKey = await campusForEmail(email);
  if (!campusKey) redirect("/login?error=INVALID_CREDENTIALS");

  try {
    await authForCampus(campusKey).api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch (error) {
    if (authErrorCode(error) === "EMAIL_NOT_VERIFIED") {
      await setActiveCampus(campusKey);
      redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
    }
    redirect("/login?error=INVALID_CREDENTIALS");
  }
  await setActiveCampus(campusKey);
  await clearAdminContext();
  redirect("/dashboard?welcome=1");
}

export async function logoutAction() {
  const campusKey = await getActiveCampusKeyOrNull();
  await clearActiveCampus();
  await clearAdminContext();
  if (campusKey) {
    try {
      await authForCampus(campusKey).api.signOut({ headers: await headers() });
    } catch {
      // ignore
    }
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

  const campusKey = await campusForEmail(email);
  if (!campusKey) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&error=INVALID_CODE`);
  }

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

  await runWithCampus(campusKey, async () => {
    const verified = await getCampusPrisma(campusKey).user.findUnique({
      where: { email },
      select: { id: true, emailVerified: true },
    });
    if (verified?.emailVerified) {
      await sendVerifiedWelcome({ userId: verified.id }).catch(() => undefined);
    }
  });

  await setActiveCampus(campusKey);
  await clearAdminContext();
  redirect("/dashboard?verified=1");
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

  const campusKey = await campusForEmail(email);
  if (!campusKey) redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);

  const user = await getCampusPrisma(campusKey).user.findUnique({
    where: { email },
    select: { emailVerified: true },
  });
  if (user?.emailVerified) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&already=1`);
  }
  await authForCampus(campusKey).api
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

  const preferred = (await getActiveCampusKeyOrNull()) ?? "GK";
  const order: CampusKey[] = preferred === "GK" ? ["GK", "BOSSO"] : ["BOSSO", "GK"];
  for (const campusKey of order) {
    try {
      await runWithCampus(campusKey, async () =>
        authForCampus(campusKey).api.resetPassword({
          body: { newPassword: password, token },
          headers: await headers(),
        }),
      );
      await setActiveCampus(campusKey);
      redirect("/login?reset=1");
    } catch {
      // Try the other campus. The token is opaque and only one DB owns it.
    }
  }
  redirect(`/reset-password?token=${encodeURIComponent(token)}&error=RESET_FAILED`);
}
