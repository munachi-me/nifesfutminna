import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { getAnyAuthSession } from "@/lib/auth/server";
import { ProgressiveRegistrationForm } from "@/components/auth/ProgressiveRegistrationForm";
import { logoutAction, registerAction } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  REQUIRED_FIELDS: "Please complete every required field.",
  PASSWORD_TOO_SHORT: "Password must be at least 10 characters.",
  INVALID_EMAIL: "Enter a valid email address.",
  GENDER_REQUIRED: "Select your gender.",
  BIRTHDAY_REQUIRED: "Select your birth day and month.",
  BIRTHDAY_INVALID: "Select a valid birth day for the chosen month.",
  LEVEL_REQUIRED: "Select your academic level.",
  CAMPUS_REQUIRED: "Select your campus.",
  REGISTRATION_FAILED: "Registration failed. The email may already be in use.",
  PHOTO_REQUIRED: "Upload a profile picture. It is required before you can join.",
  PHOTO_INVALID: "That profile picture is not valid. Use a JPG, PNG or WebP image under 5 MB.",
  ALREADY_SIGNED_IN: "This browser is already signed in. Sign out before creating another account.",
};

export const metadata = {
  title: "Create an account",
  description: "Join NIFES FUTMinna at Gidan Kwano or Bosso.",
  robots: { index: false, follow: false },
};

export default async function Register({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  const existingSession = await getAnyAuthSession();

  if (existingSession) {
    return (
      <AuthShell
        eyebrow="Already signed in"
        title="This browser has an active session."
        intro="Sign out before creating a different account."
        footer={
          <p>
            Return to your{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/dashboard">
              member dashboard
            </Link>
            .
          </p>
        }
      >
        <AuthNotice tone="info">
          You are signed in as {existingSession.session.user.name ?? existingSession.session.user.email}. Sign out before creating another account.
        </AuthNotice>
        <form action={logoutAction} className="mt-5">
          <button type="submit" className="public-btn public-btn-dark">Sign out</button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      wide
      eyebrow="Join the fellowship"
      title="Create your account."
      intro="Join NIFES FUTMinna at GK or Bosso."
      footer={
        <p>
          Already registered?{" "}
          <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/login">
            Log in
          </Link>
        </p>
      }
    >
      {error ? <AuthNotice tone="error">{ERROR_MESSAGES[error] ?? "Something went wrong. Please try again."}</AuthNotice> : null}

      <ProgressiveRegistrationForm action={registerAction} />
    </AuthShell>
  );
}
