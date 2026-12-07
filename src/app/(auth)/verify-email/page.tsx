import Link from "next/link";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { SubmitButton } from "@/components/auth/AuthFields";
import { auth } from "@/lib/auth/auth";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";
import { resendVerificationAction, verifyEmailAction } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  EMAIL_REQUIRED: "Enter the email address you registered with.",
  INVALID_CODE: "That code is not correct. Check the email and try again.",
  INVALID_LINK: "That verification link is invalid or has already been used. Request a new email below.",
  CODE_EXPIRED: "That verification link or code has expired. Request a new email below.",
  TOO_MANY_ATTEMPTS: "Too many attempts. Request a new code and try again.",
  RATE_LIMITED: "Too many requests. Wait a few minutes before trying again.",
};

export const metadata = {
  title: "Verify your email",
  description: "Open the verification link sent to your NIFES FUTMinna email address, or enter the verification code.",
  robots: { index: false, follow: false },
};

export default async function VerifyEmail({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; sent?: string; error?: string; existing?: string; already?: string }>;
}) {
  const { email = "", sent, error, existing, already } = await searchParams;
  const session = await auth.api.getSession({ headers: await headers() });
  if (session?.user?.emailVerified) redirect("/dashboard");

  const mailReady = isEmailConfigured();

  return (
    <AuthShell
      eyebrow="One last step"
      title="Verify your email."
      intro="Open the verification link we sent to your email address. If you prefer, enter the 6-digit code from the same email. This confirms the address belongs to you and opens your member dashboard."
      footer={
        <>
          <p>
            Already verified?{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/login">
              Log in
            </Link>
          </p>
          <p className="mt-3">
            Wrong email?{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/register">
              Create an account
            </Link>
          </p>
        </>
      }
    >
      {sent ? (
        <AuthNotice tone="success">
          A verification email has been sent. Open the verification link in the message. If you do not see it, check your spam or promotions folder, then request a new email below.
        </AuthNotice>
      ) : null}
      {existing ? (
        <p className="mb-5 rounded-xl border border-[#111016]/15 bg-white/70 p-3 text-sm leading-6 text-[#5c5661]">
          If this email already belongs to an account, log in with your password. If it still needs verification, we have sent a new verification email.
        </p>
      ) : null}
      {already ? <AuthNotice tone="success">This email is already verified. Log in to continue.</AuthNotice> : null}
      {error ? <AuthNotice tone="error">{ERROR_MESSAGES[error] ?? "Verification failed. Please try again."}</AuthNotice> : null}
      {!mailReady ? (
        <AuthNotice tone="error">
          Email delivery is not configured on this environment yet. Ask the NIFES FUTMinna administrator to configure Gmail SMTP before verifying accounts.
        </AuthNotice>
      ) : null}

      <form action={verifyEmailAction} className="space-y-5">
        <div>
          <label htmlFor="verify-email" className="auth-label">
            Email
          </label>
          <input
            id="verify-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            defaultValue={email}
            className="auth-input"
          />
        </div>
        <div>
          <label htmlFor="verify-code" className="auth-label">
            Verification code
          </label>
          <input
            id="verify-code"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            placeholder="000000"
            className="auth-input text-center text-2xl font-bold tracking-[0.35em]"
          />
          <p className="mt-2 text-xs leading-5 text-[#6c6570]">
            The link and code expire after a short period. Check your spam or promotions folder if the email is not in your inbox.
          </p>
        </div>
        <SubmitButton label="Verify email" pendingLabel="Verifying…" />
      </form>

      <div className="mt-7 rounded-xl border border-[#111016]/15 bg-white/55 p-4">
        <p className="text-sm font-semibold text-[#111016]">Didn&apos;t get the email?</p>
        <p className="mt-1 text-xs leading-5 text-[#6c6570]">
          Request a new verification email. For security, we limit how often it can be sent.
        </p>
        <form action={resendVerificationAction} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
          <div className="min-w-0 flex-1">
            <label htmlFor="resend-email" className="auth-label">
              Email
            </label>
            <input
              id="resend-email"
              name="email"
              type="email"
              required
              autoComplete="email"
              defaultValue={email}
              className="auth-input"
            />
          </div>
          <SubmitButton label="Resend email" pendingLabel="Sending…" />
        </form>
      </div>
    </AuthShell>
  );
}
