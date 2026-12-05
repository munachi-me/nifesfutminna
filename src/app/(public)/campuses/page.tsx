import { PublicHeader, PublicFooter } from "@/components/Brand";
import { Card } from "@/components/ui";

export default function Campuses() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-4xl px-4 py-12">
        <h1 className="text-2xl font-bold">Our campuses</h1>
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Card title="Gidan Kwano (GK)">
            <p className="text-sm text-slate-600">The main campus, home of the fellowship&apos;s DCG ministry.</p>
            <a className="mt-2 inline-block text-sm text-[var(--nifes-blue)] hover:underline" href="/campuses/gk">GK campus →</a>
          </Card>
          <Card title="Bosso">
            <p className="text-sm text-slate-600">The Bosso campus fellowship.</p>
            <a className="mt-2 inline-block text-sm text-[var(--nifes-blue)] hover:underline" href="/campuses/bosso">Bosso campus →</a>
          </Card>
        </div>
      </main>
      <PublicFooter />
    </>
  );
}
