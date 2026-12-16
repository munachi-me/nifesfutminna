"use server";

import { redirect } from "next/navigation";
import { getActiveAuthSession } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { clearAdminContext } from "@/lib/auth/admin-context";
import { setActiveCampus } from "@/lib/db/campus-context";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { parseBirthdayInput } from "@/modules/birthdays/birthday.rules";
import { validateUpload, uploadFile } from "@/modules/files/files.service";
import { completeRegistration, normalizeAcademicLevel, normalizeGender } from "@/modules/registration/registration.service";

function value(form: FormData, key: string): string {
  return String(form.get(key) ?? "").trim();
}

export async function completeOnboardingAction(form: FormData) {
  const active = await getActiveAuthSession();
  if (!active) redirect("/login");
  const session = active.session;

  const user = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, email: true, emailVerified: true, onboardingCompletedAt: true, photoFileId: true },
  });
  if (!user) redirect("/login");
  if (!user.emailVerified) redirect(`/verify-email?email=${encodeURIComponent(user.email)}`);
  if (user.onboardingCompletedAt) redirect("/dashboard");

  const fail = (code: string): never => redirect(`/onboarding?error=${encodeURIComponent(code)}`);
  const name = value(form, "name");
  const phone = value(form, "phone");
  const gender = normalizeGender(value(form, "gender"));
  const campusKey = normalizeCampusKey(value(form, "campus"));
  const academicLevel = normalizeAcademicLevel(value(form, "level"));
  const department = value(form, "department");
  const location = value(form, "location");
  const birthday = parseBirthdayInput(value(form, "birthdayDay"), value(form, "birthdayMonth"));
  const photo = form.get("photo");

  if (!name || !phone || !department || !location) return fail('PROFILE_INCOMPLETE');
  if (!gender) return fail('GENDER_REQUIRED');
  if (!campusKey) return fail('CAMPUS_REQUIRED');
  if (!academicLevel) return fail('LEVEL_REQUIRED');
  const birthdayValue = birthday.ok ? birthday.birthday : null;
  if (!birthdayValue) return fail(birthday.ok ? "BIRTHDAY_REQUIRED" : "BIRTHDAY_INVALID");
  const newPhoto = photo instanceof File && photo.size > 0 ? photo : null;
  if (!newPhoto && !user.photoFileId) return fail('PHOTO_REQUIRED');
  if (newPhoto) {
    const photoValidation = validateUpload(newPhoto.type, newPhoto.size);
    if (!photoValidation.ok) return fail("PHOTO_INVALID");
  }

  const campus = await prisma.campus.findUnique({ where: { key: campusKey }, select: { id: true } });
  if (!campus) return fail("CAMPUS_REQUIRED");

  try {
    await completeRegistration({
      userId: user.id,
      name,
      email: user.email,
      campusKey,
      gender,
      phone,
      department,
      academicLevel,
      location,
      birthdayDay: birthdayValue.day,
      birthdayMonth: birthdayValue.month,
    });
  } catch {
    fail("SAVE_FAILED");
  }

  if (newPhoto) {
    try {
      const uploaded = await uploadFile({
        actor: { id: user.id, status: "ACTIVE", campusKey, assignments: [] },
        name: newPhoto.name,
        mimeType: newPhoto.type,
        content: Buffer.from(await newPhoto.arrayBuffer()),
        category: "PROFILE_PHOTO",
        visibility: "PRIVATE",
        personal: true,
      });
      await prisma.user.update({
        where: { id: user.id },
        data: { photoFileId: uploaded.id, onboardingCompletedAt: new Date() },
      });
    } catch {
      redirect("/onboarding?error=PHOTO_INVALID");
    }
  } else {
    await prisma.user.update({
      where: { id: user.id },
      data: { onboardingCompletedAt: new Date() },
    });
  }

  await setActiveCampus(campusKey);
  await clearAdminContext();
  redirect("/dashboard?onboarded=1");
}
