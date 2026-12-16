import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { PasswordField, SubmitButton } from "@/components/auth/AuthFields";
import { getAnyAuthSession } from "@/lib/auth/server";
import { loginAction, logoutAction } from "../actions";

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
  const existing = await getAnyAuthSession();

  if (existing) {
    return (
      <AuthShell
        eyebrow="Account switch"
        title="You are already signed in."
        intro="Cookies are shared across tabs. Sign out before signing in as another member so no tab can show the wrong account."
        footer={<p><Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/dashboard">Return to your dashboard</Link></p>}
      >
        <AuthNotice tone="info">
          Signed in as {existing.session.user.name ?? existing.session.user.email}.
        </AuthNotice>
        <form action={logoutAction}>
          <button type="submit" className="auth-submit">Sign out to switch account</button>
        </form>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      eyebrow="Member portal"
      title="Welcome back"
      intro="Sign in to your member account."
      footer={
        <>
          <p>
            New here?{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/register">
              Create an account
            </Link>
          </p>
          <p className="mt-2 text-xs leading-5 text-[#6c6570]">
            Need a verification code?{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/verify-email">Resend it</Link>.
          </p>
        </>
      }
    >
      {error ? (
        <AuthNotice tone="error">
          {error === "INVALID_CREDENTIALS"
            ? "Email, username or password is incorrect."
            : error === "RATE_LIMITED"
              ? "Too many login attempts. Wait a few minutes and try again."
              : "Login failed. Please try again."}
        </AuthNotice>
      ) : null}
      {reset ? <AuthNotice tone="success">Password updated. Log in with your new password.</AuthNotice> : null}

      <form action={loginAction} className="space-y-5">
        <div>
          <label htmlFor="login-identifier" className="auth-label">
            Email or username
          </label>
          <input
            id="login-identifier"
            name="identifier"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            placeholder="Email or username"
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
