export default function ForgotPassword() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="text-2xl font-bold">Reset your password</h1>
      <p className="mt-2 text-sm text-slate-600">We will email you a time-limited, single-use reset link.</p>
      <form className="mt-6 space-y-3" action="/api/auth/forget-password" method="post">
        <label className="block text-sm">Email<input name="email" type="email" required className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <button type="submit" className="w-full rounded-md bg-[var(--nifes-blue)] px-4 py-2 font-medium text-white">Send reset link</button>
      </form>
    </main>
  );
}
