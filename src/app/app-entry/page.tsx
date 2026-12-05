import Link from "next/link";

/** Application landing/entry page (served at app host root via middleware rewrite). */
export default function AppEntry() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-6 px-4">
      <h1 className="text-center text-2xl font-bold">NIFES FUTMinna — Member portal</h1>
      <p className="text-center text-sm text-slate-600">Verified student platform for GK and Bosso campuses.</p>
      <div className="flex w-full flex-col gap-3">
        <Link href="/login" className="rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-center font-medium text-white">Log in</Link>
        <Link href="/register" className="rounded-md border border-slate-300 px-4 py-2 text-center font-medium">Create account</Link>
      </div>
    </main>
  );
}
