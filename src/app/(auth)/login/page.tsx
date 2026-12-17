import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { AuthField, AuthInput, PasswordField, SubmitButton } from "@/components/auth/AuthFields";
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
        footer={<p><Link className="auth-link" href="/dashboard">Return to your dashboard</Link></p>}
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
        <div className="space-y-2">
          <p>
            New here?{" "}
            <Link className="auth-link" href="/register">Create an account</Link>
          </p>
          <p className="text-xs leading-5">
            Need a verification code?{" "}
            <Link className="auth-link" href="/verify-email">Resend it</Link>.
          </p>
        </div>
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

      <form action={loginAction} className="space-y-3.5">
        <AuthField id="login-identifier" label="Email or username" hint="Use the email or username linked to your account.">
          <AuthInput
            id="login-identifier"
            name="identifier"
            type="text"
            required
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            placeholder="Email or username"
            aria-invalid={error === "INVALID_CREDENTIALS" ? true : undefined}
            aria-describedby="login-identifier-help"
          />
        </AuthField>
        <PasswordField
          name="password"
          label="Password"
          autoComplete="current-password"
          hint="Your password is case-sensitive."
          error={error === "INVALID_CREDENTIALS" ? "Check your email, username and password." : undefined}
        />
        <div className="flex justify-end">
          <Link className="auth-link text-xs" href="/forgot-password">Forgot password?</Link>
        </div>
        <SubmitButton label="Log in" pendingLabel="Logging in…" icon="arrowRight" />
      </form>

      <div className="mt-4 grid gap-2 rounded-xl border border-[#111016]/10 bg-white/45 p-3 text-[11px] leading-5 text-[#5c5661] sm:grid-cols-2">
        <p><span className="font-bold text-[#111016]">GK Campus</span><br />Gidan Kwano fellowship</p>
        <p><span className="font-bold text-[#111016]">Bosso Campus</span><br />Bosso fellowship</p>
      </div>
    </AuthShell>
  );
}
