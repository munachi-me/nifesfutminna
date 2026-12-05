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
      title="Choose a new password."
      intro="Use at least 10 characters. A longer passphrase is easier to remember and harder to guess."
      footer={
        <p>
          Need a new link?{" "}
          <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/forgot-password">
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
        <form action={resetPasswordAction} className="space-y-5">
          <input type="hidden" name="token" value={token ?? ""} />
          <PasswordField
            name="password"
            label="New password"
            autoComplete="new-password"
            minLength={10}
            hint="At least 10 characters."
          />
          <SubmitButton label="Update password" pendingLabel="Updating…" />
        </form>
      ) : (
        <Link href="/forgot-password" className="auth-submit">
          Request a reset link
        </Link>
      )}
    </AuthShell>
  );
}
