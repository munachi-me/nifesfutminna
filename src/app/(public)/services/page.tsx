import { PublicHeader, PublicFooter } from "@/components/Brand";
import { Card } from "@/components/ui";

export default function Services() {
  return (
    <>
      <PublicHeader />
      <main className="mx-auto max-w-3xl px-4 py-12">
        <h1 className="text-2xl font-bold">Request a service</h1>
        <p className="mt-2 text-slate-600">
          External individuals and organizations may request NIFES unit services such as Media Unit coverage for an event.
          Requests are reviewed by the relevant unit and approved by authorized leadership.
        </p>
        <form className="mt-6 space-y-3" action="/api/services/requests" method="post">
          <Card title="Request details">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Full name<input name="requesterName" required className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
              <label className="text-sm">Email<input name="requesterEmail" type="email" required className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
              <label className="text-sm">Phone<input name="requesterPhone" className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
              <label className="text-sm">Organization<input name="externalOrg" className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
            </div>
            <label className="mt-3 block text-sm">Details<textarea name="details" required rows={4} className="mt-1 w-full rounded-md border border-slate-300 p-2" /></label>
            <button type="submit" className="mt-4 rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm font-medium text-white">Submit request</button>
          </Card>
        </form>
      </main>
      <PublicFooter />
    </>
  );
}
