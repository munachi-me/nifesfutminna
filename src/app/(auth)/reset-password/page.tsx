export default function ResetPassword() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="text-2xl font-bold">Choose a new password</h1>
      <form className="mt-6 space-y-3" action="/api/auth/reset-password" method="post">
        <label className="block text-sm">New password<input name="password" type="password" required minLength={10} autoComplete="new-password" className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <button type="submit" className="w-full rounded-md bg-[var(--nifes-blue)] px-4 py-2 font-medium text-white">Set password</button>
      </form>
    </main>
  );
}
