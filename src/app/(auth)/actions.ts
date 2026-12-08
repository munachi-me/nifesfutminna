"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/client";
import { completeRegistration, normalizeAcademicLevel, normalizeGender } from "@/modules/registration/registration.service";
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

export async function registerAction(form: FormData) {
  const name = value(form, "name");
  const email = value(form, "email").toLowerCase();
  const password = value(form, "password");
  const phone = value(form, "phone");
  const gender = normalizeGender(value(form, "gender"));
  const campusKey = value(form, "campus").toUpperCase();
  const academicLevel = normalizeAcademicLevel(value(form, "level"));
  const department = value(form, "department");
  const location = value(form, "location");
  const matricNumber = value(form, "matricNumber") || null;
  const photo = form.get("photo");

  const fail = (code: string): never => redirect(`/register?error=${encodeURIComponent(code)}`);

  if (!name || !email || !password) fail("REQUIRED_FIELDS");
  if (password.length < 10) fail("PASSWORD_TOO_SHORT");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("INVALID_EMAIL");
  if (!gender) fail("GENDER_REQUIRED");
  if (!academicLevel) fail("LEVEL_REQUIRED");
  if (!phone || !department || !location) fail("REQUIRED_FIELDS");
  if (campusKey !== "GK" && campusKey !== "BOSSO") fail("CAMPUS_REQUIRED");
  if (!(photo instanceof File) || photo.size === 0) {
    return fail("PHOTO_REQUIRED");
  }
  const photoValidation = validateUpload(photo.type, photo.size);
  if (!photoValidation.ok) fail("PHOTO_INVALID");

  const campus = await prisma.campus.findUnique({ where: { key: campusKey } });
  if (!campus) fail("CAMPUS_REQUIRED");

  const requestHeaders = await headers();
  let userId: string | null = null;
  try {
    const result = await auth.api.signUpEmail({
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
      },
      headers: requestHeaders,
    });
    userId = result.user?.id ?? null;
  } catch {
    fail("REGISTRATION_FAILED");
  }
  if (!userId) {
    fail("REGISTRATION_FAILED");
    return;
  }

  const storedUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true, emailVerified: true },
  });
  if (!storedUser) {
    fail("REGISTRATION_FAILED");
    return;
  }

  // Better Auth returns a synthetic user for an existing address when email
  // verification is required. Do not run completion for that synthetic id.
  if (storedUser.id !== userId) {
    if (!storedUser.emailVerified) {
      await auth.api
        .sendVerificationOTP({
          body: { email, type: "email-verification" },
          headers: requestHeaders,
        })
        .catch(() => undefined);
    }
    redirect(`/verify-email?email=${encodeURIComponent(email)}&existing=1`);
  }
  userId = storedUser.id;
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
  });

  // The profile picture is required. If storage is temporarily unavailable,
  // verification still succeeds and the member is sent to /complete-profile.
  try {
    const uploaded = await uploadFile({
      actor: { id: registeredUserId, status: "ACTIVE", assignments: [] },
      name: photo.name,
      mimeType: photo.type,
      content: Buffer.from(await photo.arrayBuffer()),
      category: "PROFILE_PHOTO",
      visibility: "PRIVATE",
      personal: true,
    });
    await prisma.user.update({ where: { id: registeredUserId }, data: { photoFileId: uploaded.id } });
  } catch {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1&photoPending=1`);
  }

  redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
}

export async function loginAction(form: FormData) {
  const email = value(form, "email").toLowerCase();
  const password = value(form, "password");
  try {
    await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
  } catch (error) {
    if (authErrorCode(error) === "EMAIL_NOT_VERIFIED") {
      redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
    }
    redirect("/login?error=INVALID_CREDENTIALS");
  }
  await clearAdminContext();
  redirect("/dashboard?welcome=1");
}

export async function logoutAction() {
  await clearAdminContext();
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    // ignore
  }
  redirect("/login?loggedout=1");
}

export async function forgotPasswordAction(form: FormData) {
  const email = value(form, "email").toLowerCase();
  if (!email) redirect("/forgot-password?error=EMAIL_REQUIRED");
  try {
    await auth.api.requestPasswordReset({
      body: { email, redirectTo: "/reset-password" },
      headers: await headers(),
    });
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

  try {
    await auth.api.verifyEmailOTP({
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

  const verified = await prisma.user.findUnique({ where: { email }, select: { id: true, emailVerified: true } });
  if (verified?.emailVerified) {
    await sendVerifiedWelcome({ userId: verified.id }).catch(() => undefined);
  }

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

  const user = await prisma.user.findUnique({
    where: { email },
    select: { emailVerified: true },
  });
  if (user?.emailVerified) {
    redirect(`/verify-email?email=${encodeURIComponent(email)}&already=1`);
  }
  if (user) {
    await auth.api
      .sendVerificationOTP({
        body: { email, type: "email-verification" },
        headers: await headers(),
      })
      .catch(() => undefined);
  }
  redirect(`/verify-email?email=${encodeURIComponent(email)}&sent=1`);
}

export async function resetPasswordAction(form: FormData) {
  const password = value(form, "password");
  const token = value(form, "token");
  if (password.length < 10) redirect(`/reset-password?token=${encodeURIComponent(token)}&error=PASSWORD_TOO_SHORT`);
  try {
    await auth.api.resetPassword({ body: { newPassword: password, token }, headers: await headers() });
  } catch {
    redirect(`/reset-password?token=${encodeURIComponent(token)}&error=RESET_FAILED`);
  }
  redirect("/login?reset=1");
}
