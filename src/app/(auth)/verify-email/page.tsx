import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { SubmitButton } from "@/components/auth/AuthFields";
import { ResendVerificationForm } from "@/components/auth/ResendVerificationForm";
import { getActiveAuthSession } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";
import { resendVerificationAction, verifyEmailAction } from "../actions";

const ERROR_MESSAGES: Record<string, string> = {
  EMAIL_REQUIRED: "Enter the email address you registered with.",
  INVALID_CODE: "That code is not correct. Check the email and try again.",
  CODE_EXPIRED: "That verification code has expired. Request a new code below.",
  TOO_MANY_ATTEMPTS: "Too many attempts. Request a new code and try again.",
  RATE_LIMITED: "Too many requests. Wait a few minutes before trying again.",
};

function maskEmail(email: string): string {
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  return `${visible}${"*".repeat(Math.max(1, local.length - visible.length))}@${domain}`;
}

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
  if (active?.session.user.emailVerified) {
    const user = await prisma.user.findUnique({
      where: { id: active.session.user.id },
      select: { onboardingCompletedAt: true },
    });
    redirect(user?.onboardingCompletedAt ? "/dashboard" : "/onboarding");
  }

  const mailReady = isEmailConfigured();
  const masked = email ? maskEmail(email) : "";

  return (
    <AuthShell
      eyebrow="One last step"
      title="Verify your email"
      intro="Enter the 6-digit code we sent you. Verification confirms the account before profile completion."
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
          A verification email has been sent. Check spam or promotions if it does not arrive.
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
        {email ? (
          <div className="rounded-xl border border-[#111016]/15 bg-white/55 px-3 py-2.5">
            <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[#6c6570]">Verification sent to</p>
            <p className="mt-0.5 text-sm font-semibold text-[#111016]">{masked}</p>
            <input type="hidden" name="email" value={email} />
          </div>
        ) : (
          <div>
            <label htmlFor="verify-email" className="auth-label">
              Email
            </label>
            <input id="verify-email" name="email" type="email" required autoComplete="email" className="auth-input" />
          </div>
        )}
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
        <p className="mt-1 text-xs leading-5 text-[#6c6570]">Request a new code. Sending is rate-limited and the countdown prevents accidental repeats.</p>
        {email ? (
          <ResendVerificationForm action={resendVerificationAction} email={email} sent={Boolean(sent)} />
        ) : (
          <form action={resendVerificationAction} className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="resend-email" className="auth-label">
                Email
              </label>
              <input id="resend-email" name="email" type="email" required autoComplete="email" className="auth-input" />
            </div>
            <SubmitButton label="Send new code" pendingLabel="Sending…" />
          </form>
        )}
      </div>
    </AuthShell>
  );
}
