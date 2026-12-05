import { prisma } from "@/lib/db/client";
import { Card } from "@/components/ui";
import { submitServiceRequestAction } from "../../actions";

export const dynamic = "force-dynamic";

export default async function ServiceRequestPage({
  searchParams,
}: {
  searchParams: Promise<{ submitted?: string; error?: string }>;
}) {
  const { submitted, error } = await searchParams;
  const serviceTypes = await prisma.serviceType.findMany({ where: { isActive: true }, include: { unit: true }, orderBy: { name: "asc" } });

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div>
        <h1 className="text-2xl font-bold">Service request form</h1>
        <p className="mt-1 text-sm text-slate-600">No account required. Provide accurate contact details so the unit can follow up.</p>
      </div>
      {submitted ? (
        <div className="rounded-md bg-green-50 p-4 text-sm text-green-800">
          <p className="font-medium">Request received.</p>
          <p className="mt-1">Reference: <span className="font-mono">{submitted}</span></p>
          <p className="mt-1">The relevant unit and authorized leadership will review it. You will receive updates by email.</p>
        </div>
      ) : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Could not submit ({error}). Check the required fields and try again.</p> : null}

      <form action={submitServiceRequestAction}>
        <Card title="Request details">
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-sm">
              Service
              <select name="serviceTypeId" required className="mt-1 w-full rounded-md border border-slate-300 p-2">
                <option value="">Select service</option>
                {serviceTypes.map((type) => (
                  <option key={type.id} value={type.id}>{type.name}{type.unit ? ` — ${type.unit.name}` : ""}</option>
                ))}
              </select>
            </label>
            <label className="text-sm">
              Event date and time (optional)
              <input name="eventDateTime" type="datetime-local" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="text-sm">
              Full name
              <input name="requesterName" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="text-sm">
              Email
              <input name="requesterEmail" type="email" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="text-sm">
              Phone
              <input name="requesterPhone" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
            <label className="text-sm">
              Organization (optional)
              <input name="externalOrg" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
            </label>
          </div>
          <label className="mt-3 block text-sm">
            Details
            <textarea name="details" required rows={4} className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <button type="submit" className="mt-4 rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm font-medium text-white">Submit request</button>
        </Card>
      </form>
    </div>
  );
}
