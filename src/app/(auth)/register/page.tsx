import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { getAnyAuthSession } from "@/lib/auth/server";
import { RegistrationForm } from "@/components/auth/RegistrationForm";
import { logoutAction, registerAction } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  REQUIRED_FIELDS: "Please complete every required field.",
  PASSWORD_TOO_SHORT: "Password must be at least 10 characters.",
  INVALID_EMAIL: "Enter a valid email address.",
  USERNAME_REQUIRED: "Choose a username.",
  USERNAME_TOO_SHORT: "Username must be at least 3 characters.",
  USERNAME_TOO_LONG: "Username must be at most 30 characters.",
  USERNAME_INVALID: "Start with a letter and use only letters, numbers or underscores.",
  USERNAME_TAKEN: "That username is already taken. Choose another.",
  EMAIL_EXISTS: "An account with that email already exists. Log in or reset your password.",
  RATE_LIMITED: "Too many registration attempts. Wait a few minutes and try again.",
  REGISTRATION_FAILED: "Registration failed. Please try again.",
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
      eyebrow="Join the fellowship"
      title="Create your account."
      intro="Start with your name, email, username and password. You will complete your member profile after verifying your email."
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

      <RegistrationForm action={registerAction} />
    </AuthShell>
  );
}
