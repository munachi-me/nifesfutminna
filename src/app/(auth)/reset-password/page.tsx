import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { PasswordField, SubmitButton } from "@/components/auth/AuthFields";
import { resetPasswordAction } from "../actions";

export const metadata = {
  title: "Reset password",
  description: "Choose a new password for your NIFES FUTMinna member account.",
  robots: { index: false, follow: false },
};

export default async function ResetPassword({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  const hasToken = Boolean(token);

  return (
    <AuthShell
      eyebrow="Password help"
      title="Choose a new password"
      intro="Use at least 10 characters."
      footer={
        <p>
          Need a new link?{" "}
          <Link className="auth-link" href="/forgot-password">
            Request another reset email
          </Link>
        </p>
      }
    >
      {error ? <AuthNotice tone="error">The reset link is invalid or the password is too short.</AuthNotice> : null}
      {!hasToken ? (
        <AuthNotice tone="error">This reset link is incomplete. Request a new one to continue.</AuthNotice>
      ) : null}

      {hasToken ? (
        <form action={resetPasswordAction} className="space-y-3.5">
          <input type="hidden" name="token" value={token ?? ""} />
          <PasswordField
            name="password"
            label="New password"
            autoComplete="new-password"
            minLength={10}
            placeholder="At least 10 characters"
            hint="Use at least 10 characters. A longer, unique password is safer."
          />
          <div className="auth-password-notes">
            <p>Choose a password you do not use on another site.</p>
            <p>You will use it the next time you sign in.</p>
          </div>
          <SubmitButton label="Update password" pendingLabel="Updating…" icon="check" />
        </form>
      ) : (
        <Link href="/forgot-password" className="auth-submit">
          Request a reset link
        </Link>
      )}
    </AuthShell>
  );
}
