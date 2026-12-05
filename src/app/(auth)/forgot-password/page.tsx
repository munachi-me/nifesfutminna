import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { SubmitButton } from "@/components/auth/AuthFields";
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
      title="Forgot your password?"
      intro="Enter your account email. If an account exists for that address, we will send a reset link."
      footer={
        <p>
          Remembered it?{" "}
          <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/login">
            Back to login
          </Link>
        </p>
      }
    >
      {sent ? <AuthNotice tone="success">If the email exists, a reset link has been sent. Check your inbox and spam folder.</AuthNotice> : null}
      {error ? <AuthNotice tone="error">Enter your email address.</AuthNotice> : null}

      <form action={forgotPasswordAction} className="space-y-5">
        <div>
          <label htmlFor="forgot-email" className="auth-label">
            Email
          </label>
          <input
            id="forgot-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            className="auth-input"
          />
        </div>
        <SubmitButton label="Send reset link" pendingLabel="Sending…" />
      </form>
    </AuthShell>
  );
}
