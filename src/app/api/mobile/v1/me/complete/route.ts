import { prisma } from "@/lib/db/client";
import { completeRegistration, normalizeAcademicLevel, normalizeGender } from "@/modules/registration/registration.service";
import { parseBirthdayInput } from "@/modules/birthdays/birthday.rules";
import { validateUpload, uploadFile } from "@/modules/files/files.service";
import { isMobileResponse, mobileError, mobileJson, mobileUserForId, requireMobileActor } from "@/lib/api/mobile";
import type { MobileOnboardingRequest } from "@nifes/contracts";

export async function POST(request: Request) {
  const session = await requireMobileActor(request, { requireReady: false });
  if (isMobileResponse(session)) return session;
  if (!session.access.emailVerified) return mobileError("EMAIL_NOT_VERIFIED", 403);

  const body = (await request.json().catch(() => null)) as Partial<MobileOnboardingRequest> | null;
  if (!body) return mobileError("INVALID_BODY", 400);
  const name = body.name?.trim() ?? "";
  const phone = body.phone?.trim() ?? "";
  const department = body.department?.trim() ?? "";
  const location = body.location?.trim() ?? "";
  const gender = normalizeGender(body.gender);
  const campusKey = body.campus === "BOSSO" ? "BOSSO" : body.campus === "GK" ? "GK" : null;
  const academicLevel = normalizeAcademicLevel(body.level);
  const birthday = parseBirthdayInput(body.birthdayDay, body.birthdayMonth);

  if (!name || !phone || !department || !location) return mobileError("PROFILE_INCOMPLETE", 400);
  if (!gender) return mobileError("GENDER_REQUIRED", 400);
  if (!campusKey) return mobileError("CAMPUS_REQUIRED", 400);
  if (!academicLevel) return mobileError("LEVEL_REQUIRED", 400);
  if (!birthday.ok || !birthday.birthday) return mobileError("BIRTHDAY_INVALID", 400);

  const existing = await prisma.user.findUnique({ where: { id: session.actor.id }, select: { photoFileId: true, email: true } });
  if (!existing) return mobileError("ACCOUNT_UNAVAILABLE", 404);

  let photoFileId = existing.photoFileId;
  if (body.photoBase64) {
    const mimeType = body.photoMimeType ?? "image/jpeg";
    const content = Buffer.from(body.photoBase64, "base64");
    const validation = validateUpload(mimeType, content.byteLength);
    if (!validation.ok || validation.kind !== "IMAGE") return mobileError("PHOTO_INVALID", 400);
    try {
      const uploaded = await uploadFile({
        actor: session.actor,
        name: body.photoName ?? "profile.jpg",
        mimeType,
        content,
        category: "PROFILE_PHOTO",
        visibility: "PUBLIC",
        personal: true,
      });
      photoFileId = uploaded.id;
    } catch {
      return mobileError("PHOTO_INVALID", 400);
    }
  }
  if (!photoFileId) return mobileError("PHOTO_REQUIRED", 400);

  try {
    await completeRegistration({
      userId: session.actor.id,
      name,
      email: existing.email,
      campusKey,
      gender,
      phone,
      department,
      academicLevel,
      location,
      birthdayDay: birthday.birthday.day,
      birthdayMonth: birthday.birthday.month,
    });
  } catch {
    return mobileError("SAVE_FAILED", 400);
  }

  await prisma.user.update({
    where: { id: session.actor.id },
    data: { photoFileId, onboardingCompletedAt: new Date() },
  });

  const user = await mobileUserForId(session.actor.id, session.actor);
  return mobileJson({ user, ready: true });
}
