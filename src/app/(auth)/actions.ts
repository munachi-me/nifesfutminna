"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/auth";
import { prisma } from "@/lib/db/client";
import { completeRegistration, normalizeAcademicLevel, normalizeGender } from "@/modules/registration/registration.service";
import { uploadFile } from "@/modules/files/files.service";


function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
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

  const fail = (code: string) => redirect(`/register?error=${encodeURIComponent(code)}`);

  if (!name || !email || !password) fail("REQUIRED_FIELDS");
  if (password.length < 10) fail("PASSWORD_TOO_SHORT");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) fail("INVALID_EMAIL");
  if (!gender) fail("GENDER_REQUIRED");
  if (!academicLevel) fail("LEVEL_REQUIRED");
  if (!phone || !department || !location) fail("REQUIRED_FIELDS");
  if (campusKey !== "GK" && campusKey !== "BOSSO") fail("CAMPUS_REQUIRED");

  const campus = await prisma.campus.findUnique({ where: { key: campusKey } });
  if (!campus) fail("CAMPUS_REQUIRED");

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
      headers: await headers(),
    });
    userId = result.user?.id ?? null;
  } catch {
    fail("REGISTRATION_FAILED");
  }
  if (!userId) {
    fail("REGISTRATION_FAILED");
    return;
  }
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

  // Optional profile picture. A failed upload never blocks registration.
  const photo = form.get("photo");
  if (photo instanceof File && photo.size > 0) {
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
      // Storage not configured or validation failed; registration still succeeds.
    }
  }

  redirect("/dashboard");
}

export async function loginAction(form: FormData) {
  const email = value(form, "email").toLowerCase();
  const password = value(form, "password");
  let userId: string | null = null;
  try {
    const result = await auth.api.signInEmail({ body: { email, password }, headers: await headers() });
    userId = result.user?.id ?? null;
  } catch {
    redirect("/login?error=INVALID_CREDENTIALS");
  }
  const now = new Date();
  const adminAssignment = userId
    ? await prisma.roleAssignment.findFirst({
        where: {
          userId,
          effectiveFrom: { lte: now },
          OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
          role: { rolePerms: { some: {} } },
        },
        select: { id: true },
      })
    : null;
  redirect(adminAssignment ? "/admin" : "/dashboard");
}

export async function logoutAction() {
  try {
    await auth.api.signOut({ headers: await headers() });
  } catch {
    // ignore
  }
  redirect("/login");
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
