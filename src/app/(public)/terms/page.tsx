import { PublicHeader, PublicFooter } from "@/components/Brand";

export default function Terms() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-2xl font-bold">Terms of use</h1>
        <p className="mt-4 text-slate-600">
          Terms of use for the NIFES FUTMinna platform will be published after approval by NIFES leadership.
        </p>
      </main>
      <PublicFooter />
    </>
  );
}
