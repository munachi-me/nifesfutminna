import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { PasswordField, SubmitButton } from "@/components/auth/AuthFields";
import { loginAction } from "../actions";
import { AUTH_PHOTOS } from "@/content/media";

export const metadata = {
  title: "Log in",
  description: "Log in to the NIFES FUTMinna member portal.",
  robots: { index: false, follow: false },
};

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const { error, reset } = await searchParams;

  return (
    <AuthShell
      photo={AUTH_PHOTOS.login}
      eyebrow="Member portal"
      title="Welcome back."
      intro="Log in to your member account and pick up where you left off."
      footer={
        <>
          <p>
            New here?{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/register">
              Create an account
            </Link>
          </p>
          <p className="mt-3 text-xs leading-5 text-[#6c6570]">
            New accounts verify their email with a 6-digit code before opening the member dashboard.{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/verify-email">
              Resend a verification code
            </Link>
            .
          </p>
        </>
      }
    >
      {error ? (
        <AuthNotice tone="error">
          {error === "INVALID_CREDENTIALS" ? "Email or password is incorrect." : "Login failed. Please try again."}
        </AuthNotice>
      ) : null}
      {reset ? <AuthNotice tone="success">Password updated. Log in with your new password.</AuthNotice> : null}

      <form action={loginAction} className="space-y-5">
        <div>
          <label htmlFor="login-email" className="auth-label">
            Email
          </label>
          <input
            id="login-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            autoFocus
            className="auth-input"
          />
        </div>
        <PasswordField name="password" label="Password" autoComplete="current-password" />
        <SubmitButton label="Log in" pendingLabel="Logging in…" />
      </form>

      <div className="mt-5 text-right">
        <Link className="text-sm font-semibold text-[#c2186f] hover:text-[#111016]" href="/forgot-password">
          Forgot password?
        </Link>
      </div>
    </AuthShell>
  );
}
