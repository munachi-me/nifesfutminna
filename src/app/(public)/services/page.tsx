import { prisma } from "@/lib/db/client";
import { Card } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function Services() {
  const serviceTypes = await prisma.serviceType.findMany({ where: { isActive: true }, include: { unit: true }, orderBy: { name: "asc" } });
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Request a service</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          External individuals and organizations may request NIFES unit services such as Media Unit coverage for an event.
          Requests are reviewed by the relevant unit and approved by authorized leadership. You do not need an account.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {serviceTypes.map((type) => (
          <Card key={type.id} title={type.name}>
            <p className="text-sm text-slate-600">{type.description ?? "Service available on request."}</p>
            <p className="mt-1 text-xs text-slate-400">{type.unit ? `${type.unit.name} unit` : "Fellowship-wide"}</p>
          </Card>
        ))}
      </div>
      <a className="inline-block rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm font-medium text-white" href="/services/request">
        Start a service request
      </a>
    </div>
  );
}
