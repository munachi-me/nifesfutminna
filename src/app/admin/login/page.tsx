import Link from "next/link";
import { AuthNotice, AuthShell } from "@/components/auth/AuthShell";
import { AdminLoginForm } from "./AdminLoginForm";

export const metadata = {
  title: "Administration login",
  description: "Sign in to an administrative position using an existing NIFES FUTMinna member account.",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  INVALID_ADMIN_LOGIN: "Email, position or password is incorrect, or that administrative position is no longer active.",
  RATE_LIMITED: "Too many failed attempts. Wait a few minutes before trying again.",
};

export default async function AdminLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const { error } = await searchParams;
  return (
    <AuthShell
      eyebrow="Administration"
      title="Enter your admin context."
      intro="Use the same member account and password you already use for the member portal. Your selected position determines what you can access."
      footer={
        <div className="space-y-2">
          <p>
            Not an administrator?{" "}
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/login">
              Member login
            </Link>
          </p>
          <p>
            <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/super-admin/login">
              Super Administrator login
            </Link>
          </p>
        </div>
      }
    >
      {error ? <AuthNotice tone="error">{ERRORS[error] ?? "Administrator login failed."}</AuthNotice> : null}
      <AdminLoginForm />
    </AuthShell>
  );
}
