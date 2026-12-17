import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { AuthField, AuthInput, SubmitButton } from "@/components/auth/AuthFields";
import { forgotPasswordAction } from "../actions";

export const metadata = {
  title: "Forgot password",
  description: "Request a password reset for your NIFES FUTMinna member account.",
  robots: { index: false, follow: false },
};

export default async function ForgotPassword({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const { sent, error } = await searchParams;

  return (
    <AuthShell
      eyebrow="Password help"
      title="Reset your password"
      intro="We will email a reset link if the account exists."
      footer={
        <p>
          Remembered it?{" "}
          <Link className="auth-link" href="/login">
            Back to login
          </Link>
        </p>
      }
    >
      {sent ? <AuthNotice tone="success">If the email exists, a reset link has been sent. Check your inbox and spam folder.</AuthNotice> : null}
      {error ? <AuthNotice tone="error">Enter your email address.</AuthNotice> : null}

      <form action={forgotPasswordAction} className="space-y-3.5">
        <AuthField id="forgot-email" label="Email" hint="Use the email linked to your member account.">
          <AuthInput
            id="forgot-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            placeholder="you@example.com"
            aria-invalid={error ? true : undefined}
            aria-describedby="forgot-email-help"
          />
        </AuthField>
        <SubmitButton label="Send reset link" pendingLabel="Sending…" icon="mail" />
      </form>

      <div className="auth-resend-panel">
        <p className="auth-resend-title">What happens next?</p>
        <p className="auth-resend-copy">If the account exists, a reset link will arrive by email. The link expires for your security. Check spam or promotions if it does not appear.</p>
      </div>
    </AuthShell>
  );
}
