import Link from "next/link";
import { findCompletionByCode } from "@/modules/training/training.service";

export const metadata = {
  title: "Certificate verification",
  robots: { index: false, follow: false },
};

export default async function CertificateVerification({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const completion = await findCompletionByCode(decodeURIComponent(code));

  return (
    <main className="mx-auto flex min-h-screen max-w-2xl items-center px-5 py-16">
      <section className="w-full rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-[#b01360]">NIFES FUTMinna</p>
        <h1 className="mt-3 text-3xl font-black text-slate-900">Certificate verification</h1>
        {completion ? (
          <>
            <p className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm font-semibold text-emerald-800">This certificate is valid.</p>
            <dl className="mt-6 space-y-4 text-sm">
              <div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Member</dt><dd className="mt-1 text-lg font-bold text-slate-900">{completion.user.name}</dd></div>
              <div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Training</dt><dd className="mt-1 text-lg font-semibold text-slate-900">{completion.title}</dd></div>
              <div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Completed</dt><dd className="mt-1 text-slate-700">{completion.completedAt.toLocaleDateString("en-NG", { dateStyle: "long" })}</dd></div>
              <div><dt className="text-xs font-bold uppercase tracking-wide text-slate-500">Certificate code</dt><dd className="mt-1 font-mono text-slate-700">{completion.certificateCode}</dd></div>
            </dl>
            <p className="mt-6 text-xs leading-5 text-slate-500">The PDF is available to the member and authorised campus administrators after signing in.</p>
          </>
        ) : (
          <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm font-semibold text-rose-800">No certificate matches that code. Check the code and try again.</p>
        )}
        <Link className="mt-8 inline-block text-sm font-semibold text-[#c2186f] hover:underline" href="/">Back to NIFES FUTMinna</Link>
      </section>
    </main>
  );
}
