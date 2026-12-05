import { forgotPasswordAction } from "../actions";

export default async function ForgotPassword({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string }>;
}) {
  const { sent, error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="text-2xl font-bold">Forgot password</h1>
      <p className="mt-1 text-sm text-slate-600">
        Enter your account email. If it exists, we will send a reset link through the NIFES Gmail account.
      </p>
      {sent ? <p className="mt-3 rounded-md bg-green-50 p-3 text-sm text-green-700">If the email exists, a reset link has been sent.</p> : null}
      {error ? <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">Enter your email address.</p> : null}
      <form action={forgotPasswordAction} className="mt-6 space-y-3">
        <label className="block text-sm">
          Email
          <input name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
        </label>
        <button type="submit" className="w-full rounded-md bg-[var(--nifes-blue)] px-4 py-2 font-medium text-white">
          Send reset link
        </button>
      </form>
      <p className="mt-4 text-sm text-slate-600">
        <a className="text-[var(--nifes-blue)] hover:underline" href="/login">
          Back to login
        </a>
      </p>
    </main>
  );
}
