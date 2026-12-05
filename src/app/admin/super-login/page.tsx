import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { superAdminLoginAction } from "../login/actions";
import { AUTH_PHOTOS } from "@/content/media";

export const metadata = {
  title: "Super Administrator login",
  description: "Environment-authenticated Super Administrator access.",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  INVALID_SUPER_ADMIN_LOGIN: "Username or password is incorrect.",
  RATE_LIMITED: "Too many failed attempts. Wait a few minutes before trying again.",
  NOT_CONFIGURED: "Super Administrator login is not configured on this deployment.",
};

export default async function SuperAdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <AuthShell
      photo={AUTH_PHOTOS.super}
      eyebrow="System access"
      title="Super Administrator."
      intro="This account is provided by the deployment environment. It is not a member account and cannot be created through registration."
      footer={
        <p>
          Member administrator?{" "}
          <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/admin/login">
            Use the administrative login
          </Link>
        </p>
      }
    >
      {error ? <AuthNotice tone="error">{ERRORS[error] ?? "Super Administrator login failed."}</AuthNotice> : null}
      <form action={superAdminLoginAction} className="space-y-5">
        <div>
          <label htmlFor="super-username" className="auth-label">
            Username
          </label>
          <input
            id="super-username"
            name="username"
            type="text"
            required
            autoComplete="username"
            autoFocus
            className="auth-input mt-1"
          />
        </div>
        <div>
          <label htmlFor="super-password" className="auth-label">
            Password
          </label>
          <input
            id="super-password"
            name="password"
            type="password"
            required
            autoComplete="current-password"
            className="auth-input mt-1"
          />
        </div>
        <button
          type="submit"
          className="w-full rounded-xl bg-[#111016] px-4 py-3 text-sm font-bold text-white hover:bg-[#2a2838]"
        >
          Sign in as Super Administrator
        </button>
      </form>
    </AuthShell>
  );
}
