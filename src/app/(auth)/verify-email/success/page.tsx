import Link from "next/link";
import { AuthShell } from "@/components/auth/AuthShell";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Email verified",
  description: "Your NIFES FUTMinna email address has been verified.",
  robots: { index: false, follow: false },
};

export default function VerifyEmailSuccess() {
  return (
    <AuthShell
      eyebrow="Email verified"
      title="You are verified."
      intro="Your email address is confirmed. You can now open the member dashboard."
      footer={
        <p>
          Need help?{" "}
          <Link className="font-semibold text-[#c2186f] hover:text-[#111016]" href="/contact">
            Contact the fellowship
          </Link>
        </p>
      }
    >
      <div className="space-y-4">
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm leading-6 text-emerald-900">
          Email verification is complete. Log in with your password to continue.
        </p>
        <Link href="/login?verified=1" className="public-btn public-btn-dark inline-flex w-full justify-center">
          Go to login
        </Link>
      </div>
    </AuthShell>
  );
}
