import { getAdminActor } from "@/lib/auth/admin-server";
import { Card, EmptyState } from "@/components/ui";
import { hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listServiceRequestsForActor } from "@/modules/services/service-requests.service";
import { reviewServiceRequestAction } from "@/app/admin/actions";

const STATUSES = ["UNDER_REVIEW", "APPROVED", "DECLINED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "ARCHIVED"] as const;

export default async function AdminServices({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["services:manage", "services:review"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have service request access.</p>;
  }
  const { updated, error } = await searchParams;
  const requests = await listServiceRequestsForActor(actor);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Service requests</h1>
        <p className="mt-1 text-sm text-slate-600">
          External requesters do not need accounts. Requests are reviewed by the relevant unit and authorized leadership.
        </p>
      </div>
      {updated ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Request updated.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Action failed ({error}).</p> : null}

      {requests.length === 0 ? <EmptyState message="No service requests in your scope." /> : (
        <div className="space-y-3">
          {requests.map((request) => (
            <Card key={request.id} title={`${request.requesterName} — ${request.serviceType.name}`}>
              <p className="text-sm text-slate-700">{request.details}</p>
              <p className="mt-1 text-xs text-slate-500">
                {request.requesterEmail}{request.requesterPhone ? ` · ${request.requesterPhone}` : ""}
                {request.externalOrg ? ` · ${request.externalOrg}` : ""}
              </p>
              <p className="text-xs text-slate-500">
                Status: {request.status.toLowerCase().replaceAll("_", " ")}
                {request.eventDateTime ? ` · Event ${request.eventDateTime.toISOString().slice(0, 16).replace("T", " ")}` : ""}
                {request.serviceType.unit ? ` · ${request.serviceType.unit.name}` : ""}
              </p>
              <form action={reviewServiceRequestAction} className="mt-2 flex flex-wrap items-end gap-2">
                <input type="hidden" name="requestId" value={request.id} />
                <select name="status" required className="rounded-md border border-slate-300 p-1.5 text-sm">
                  {STATUSES.map((status) => <option key={status} value={status}>{status.toLowerCase().replaceAll("_", " ")}</option>)}
                </select>
                <input name="note" placeholder="Decision note" className="rounded-md border border-slate-300 p-1.5 text-sm" />
                <button className="rounded-md bg-[var(--nifes-blue)] px-3 py-1.5 text-sm text-white">Update</button>
              </form>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
