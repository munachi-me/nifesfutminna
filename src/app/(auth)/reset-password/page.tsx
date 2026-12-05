import { resetPasswordAction } from "../actions";

export default async function ResetPassword({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="text-2xl font-bold">Reset password</h1>
      {error ? <p className="mt-3 rounded-md bg-red-50 p-3 text-sm text-red-700">The reset link is invalid or the password is too short.</p> : null}
      <form action={resetPasswordAction} className="mt-6 space-y-3">
        <input type="hidden" name="token" value={token ?? ""} />
        <label className="block text-sm">
          New password (min 10 characters)
          <input name="password" type="password" required minLength={10} autoComplete="new-password" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
        </label>
        <button type="submit" className="w-full rounded-md bg-[var(--nifes-blue)] px-4 py-2 font-medium text-white">
          Update password
        </button>
      </form>
    </main>
  );
}
