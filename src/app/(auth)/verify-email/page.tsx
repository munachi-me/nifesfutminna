import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { SubmitButton } from "@/components/auth/AuthFields";
import { getActiveAuthSession } from "@/lib/auth/server";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";
import { resendVerificationAction, verifyEmailAction } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  EMAIL_REQUIRED: "Enter the email address you registered with.",
  INVALID_CODE: "That code is not correct. Check the email and try again.",
  CODE_EXPIRED: "That verification code has expired. Request a new code below.",
  TOO_MANY_ATTEMPTS: "Too many attempts. Request a new code and try again.",
  RATE_LIMITED: "Too many requests. Wait a few minutes before trying again.",
};

export const metadata = {
  title: "Verify your email",
  description: "Enter the one-time verification code sent to your NIFES FUTMinna email address.",
  robots: { index: false, follow: false },
};

export default async function VerifyEmail({
  searchParams,
}: {
  searchParams: Promise<{ email?: string; sent?: string; error?: string; existing?: string; already?: string }>;
}) {
  const { email = "", sent, error, existing, already } = await searchParams;
  const active = await getActiveAuthSession();
  if (active?.session.user.emailVerified) redirect("/dashboard");

  const mailReady = isEmailConfigured();

  return (
    <AuthShell
      eyebrow="One last step"
      title="Verify your email"
      intro="Enter the 6-digit code we sent you."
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
          A new code has been sent. Check spam or promotions if it does not arrive.
        </AuthNotice>
      ) : null}
      {existing ? (
        <p className="mb-5 rounded-xl border border-[#111016]/15 bg-white/70 p-3 text-sm leading-6 text-[#5c5661]">
          If this email already has an account, log in. Otherwise we have sent a new code.
        </p>
      ) : null}
      {already ? <AuthNotice tone="success">This email is already verified. Log in to continue.</AuthNotice> : null}
      {error ? <AuthNotice tone="error">{ERROR_MESSAGES[error] ?? "Verification failed. Please try again."}</AuthNotice> : null}
      {!mailReady ? (
        <AuthNotice tone="error">
          Email delivery is not configured. Ask an administrator to configure Gmail SMTP.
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
          <p className="mt-2 text-xs leading-5 text-[#6c6570]">Single-use code. Check spam or promotions if needed.</p>
        </div>
        <SubmitButton label="Verify email" pendingLabel="Verifying…" />
      </form>

      <div className="mt-7 rounded-xl border border-[#111016]/15 bg-white/55 p-4">
        <p className="text-sm font-semibold text-[#111016]">Didn&apos;t get the code?</p>
        <p className="mt-1 text-xs leading-5 text-[#6c6570]">Request a new code. Sending is rate-limited.</p>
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
          <SubmitButton label="Send new code" pendingLabel="Sending…" />
        </form>
      </div>
    </AuthShell>
  );
}
