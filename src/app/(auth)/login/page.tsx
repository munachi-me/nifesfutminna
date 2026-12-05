export default function Login() {
  return (
    <main className="mx-auto flex min-h-screen max-w-sm flex-col justify-center px-4">
      <h1 className="text-2xl font-bold">Log in</h1>
      <form className="mt-6 space-y-3" action="/api/auth/sign-in/email" method="post">
        <label className="block text-sm">Email<input name="email" type="email" required autoComplete="email" className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <label className="block text-sm">Password<input name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
        <button type="submit" className="w-full rounded-md bg-[var(--nifes-blue)] px-4 py-2 font-medium text-white">Log in</button>
      </form>
      <p className="mt-4 text-sm text-slate-600"><a className="text-[var(--nifes-blue)] hover:underline" href="/forgot-password">Forgot password?</a></p>
      <p className="mt-1 text-sm text-slate-600">New here? <a className="text-[var(--nifes-blue)] hover:underline" href="/register">Create an account</a></p>
    </main>
  );
}
