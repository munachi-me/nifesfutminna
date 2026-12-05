import { PublicHeader, PublicFooter } from "@/components/Brand";
import { Card } from "@/components/ui";

export default function Home() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-6xl px-4 py-12">
        <h1 className="text-3xl font-bold sm:text-4xl">NIFES FUTMinna</h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          The Nigeria Fellowship of Evangelical Students at the Federal University of Technology, Minna —
          serving the Gidan Kwano (GK) and Bosso campuses.
        </p>
        <div className="mt-8 grid gap-4 sm:grid-cols-3">
          <Card title="Join the fellowship">
            <p className="text-sm text-slate-600">Register on the member portal. Campus leadership verifies every student account.</p>
            <a href="/register" className="mt-3 inline-block rounded-md bg-[var(--nifes-blue)] px-3 py-1.5 text-sm font-medium text-white">Create account</a>
          </Card>
          <Card title="Programs">
            <p className="text-sm text-slate-600">Central, campus, unit, family and DCG programs across both campuses.</p>
            <a href="/programs" className="mt-3 inline-block text-sm font-medium text-[var(--nifes-blue)] hover:underline">See programs</a>
          </Card>
          <Card title="Request a service">
            <p className="text-sm text-slate-600">External requests such as Media Unit coverage for your event.</p>
            <a href="/services" className="mt-3 inline-block text-sm font-medium text-[var(--nifes-blue)] hover:underline">Submit a request</a>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
