import Link from "next/link";
import { BrandMark } from "@/components/Brand";
import { loginAction } from "../actions";

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; reset?: string }>;
}) {
  const { error, reset } = await searchParams;

  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top_left,rgb(59_59_152_/_0.12),transparent_32rem),radial-gradient(circle_at_bottom_right,rgb(233_30_140_/_0.08),transparent_28rem)] px-4 py-12">
      <div className="w-full max-w-md">
        <Link href="/" className="mx-auto mb-6 flex w-fit items-center gap-3">
          <BrandMark size={44} />
          <span>
            <span className="block font-bold tracking-tight text-slate-900">NIFES FUTMinna</span>
            <span className="block text-[11px] font-medium uppercase tracking-[0.16em] text-slate-500">Member portal</span>
          </span>
        </Link>

        <div className="rounded-3xl border border-slate-200/80 bg-white p-6 shadow-[0_30px_80px_-40px_rgb(15_23_42_/_0.45)] sm:p-8">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Welcome back</h1>
          <p className="mt-1 text-sm text-slate-600">Log in to your member account.</p>

          {error ? (
            <p className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
              {error === "INVALID_CREDENTIALS" ? "Email or password is incorrect." : "Login failed. Please try again."}
            </p>
          ) : null}
          {reset ? (
            <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
              Password updated. Log in with your new password.
            </p>
          ) : null}

          <form action={loginAction} className="mt-6 space-y-4">
            <label className="field-label">
              Email
              <input name="email" type="email" required autoComplete="email" className="field" />
            </label>
            <label className="field-label">
              Password
              <input name="password" type="password" required autoComplete="current-password" className="field" />
            </label>
            <button type="submit" className="btn-primary w-full">Log in</button>
          </form>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-sm">
            <Link className="font-medium text-brand hover:text-brand-dark" href="/forgot-password">
              Forgot password?
            </Link>
            <p className="text-slate-600">
              New here?{" "}
              <Link className="font-semibold text-brand hover:text-brand-dark" href="/register">
                Create an account
              </Link>
            </p>
          </div>
        </div>

        <p className="mt-5 text-center text-xs text-slate-500">
          General membership is active immediately. No email verification is required.
        </p>
      </div>
    </main>
  );
}
