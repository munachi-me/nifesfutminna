import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { AuthField, AuthInput, SubmitButton } from "@/components/auth/AuthFields";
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
      eyebrow="Verify your account"
      title="Verify your email"
      intro="Enter the 6-digit code we sent you. Verification confirms the account before profile completion."
      footer={
        <div className="space-y-2">
          <p>
            Already verified?{" "}
            <Link className="auth-link" href="/login">Log in</Link>
          </p>
          <p>
            Wrong email?{" "}
            <Link className="auth-link" href="/register">Create an account</Link>
          </p>
        </div>
      }
    >
      {sent ? (
        <AuthNotice tone="success">
          A verification email has been sent. Check spam or promotions if it does not arrive.
        </AuthNotice>
      ) : null}
      {existing ? (
        <AuthNotice tone="info">
          If this email already has an account, log in. Otherwise we have sent a new code.
        </AuthNotice>
      ) : null}
      {already ? <AuthNotice tone="success">This email is already verified. Log in to continue.</AuthNotice> : null}
      {error ? <AuthNotice tone="error">{ERROR_MESSAGES[error] ?? "Verification failed. Please try again."}</AuthNotice> : null}
      {!mailReady ? (
        <AuthNotice tone="error">
          Email delivery is not configured. Ask an administrator to configure Gmail SMTP.
        </AuthNotice>
      ) : null}

      <div className="auth-section-label">
        <span>Email confirmation</span>
        <span>Step 2 of 2</span>
      </div>

      <form action={verifyEmailAction} className="space-y-3.5">
        {email ? (
          <div className="auth-context-box">
            <div className="min-w-0">
              <p className="auth-context-label">Verification sent to</p>
              <p className="auth-context-value" title={email}>{masked}</p>
            </div>
            <span className="auth-context-status">Sent</span>
            <input type="hidden" name="email" value={email} />
          </div>
        ) : (
          <AuthField id="verify-email" label="Email" hint="Use the email address you registered with.">
            <AuthInput id="verify-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" aria-describedby="verify-email-help" />
          </AuthField>
        )}

        <AuthField
          id="verify-code"
          label="Verification code"
          hint="Single-use code. Check spam or promotions if needed."
        >
          <AuthInput
            id="verify-code"
            name="otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            autoFocus
            placeholder="000000"
            className="auth-code-input"
            aria-invalid={error ? true : undefined}
            aria-describedby="verify-code-help"
          />
        </AuthField>

        <SubmitButton label="Verify email" pendingLabel="Verifying…" icon="check" />
      </form>

      <div className="auth-resend-panel">
        <p className="auth-resend-title">Didn&apos;t get the code?</p>
        <p className="auth-resend-copy">Request a new code. Sending is rate-limited and the countdown prevents accidental repeats.</p>
        {email ? (
          <ResendVerificationForm action={resendVerificationAction} email={email} sent={Boolean(sent)} />
        ) : (
          <form action={resendVerificationAction} className="mt-3 space-y-2.5">
            <AuthField id="resend-email" label="Email" hint="Use the email address you registered with.">
              <AuthInput id="resend-email" name="email" type="email" required autoComplete="email" aria-describedby="resend-email-help" />
            </AuthField>
            <SubmitButton label="Send new code" pendingLabel="Sending…" className="auth-submit-inline" />
          </form>
        )}
      </div>
    </AuthShell>
  );
}
