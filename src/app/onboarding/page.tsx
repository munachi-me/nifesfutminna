import { redirect } from "next/navigation";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { ProfileOnboardingForm } from "@/components/auth/ProfileOnboardingForm";
import { getActiveAuthSession } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { completeOnboardingAction } from "./actions";

const ERROR_MESSAGES: Record<string, string> = {
  PROFILE_INCOMPLETE: "Complete every required profile field.",
  GENDER_REQUIRED: "Select your gender.",
  CAMPUS_REQUIRED: "Select your campus.",
  LEVEL_REQUIRED: "Select your academic level.",
  BIRTHDAY_REQUIRED: "Select your birth day and month.",
  BIRTHDAY_INVALID: "Select a valid birth day for the chosen month.",
  PHOTO_REQUIRED: "Upload a profile picture before finishing.",
  PHOTO_INVALID: "That profile picture is not valid. Use a JPG, PNG or WebP under 5 MB.",
  SAVE_FAILED: "We could not save your profile. Please try again.",
};

export const metadata = {
  title: "Complete your profile",
  description: "Finish your NIFES FUTMinna member profile.",
  robots: { index: false, follow: false },
};

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; verified?: string }>;
}) {
  const { error, verified } = await searchParams;
  const active = await getActiveAuthSession();
  if (!active) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: active.session.user.id },
    select: {
      id: true,
      name: true,
      email: true,
      emailVerified: true,
      username: true,
      onboardingCompletedAt: true,
      phone: true,
      gender: true,
      campusId: true,
      department: true,
      academicLevel: true,
      location: true,
      birthdayDay: true,
      birthdayMonth: true,
      photoFileId: true,
      campus: { select: { key: true } },
    },
  });
  if (!user) redirect("/login");
  if (!user.emailVerified) redirect(`/verify-email?email=${encodeURIComponent(user.email)}`);
  if (user.onboardingCompletedAt && user.photoFileId) redirect("/dashboard");

  return (
    <AuthShell
      wide
      eyebrow="Member onboarding"
      title="Complete your member profile."
      intro={`${verified ? "Email verified. " : ""}This is the last step before your member portal opens. Your account stays the same — we are only adding your profile.`}
      footer={<p>Signed in as {user.email}. Your username and email remain linked to this account.</p>}
    >
      {verified ? <AuthNotice tone="success">Email verified. Your account is active — complete the profile to open the member portal.</AuthNotice> : null}
      {error ? <AuthNotice tone="error">{ERROR_MESSAGES[error] ?? "Something went wrong. Please try again."}</AuthNotice> : null}
      <ProfileOnboardingForm
        action={completeOnboardingAction}
        initial={{
          name: user.name,
          email: user.email,
          username: user.username,
          phone: user.phone,
          gender: user.gender,
          campus: user.campus?.key ?? null,
          department: user.department,
          level: user.academicLevel,
          location: user.location,
          birthdayDay: user.birthdayDay,
          birthdayMonth: user.birthdayMonth,
          hasPhoto: Boolean(user.photoFileId),
        }}
      />
    </AuthShell>
  );
}
