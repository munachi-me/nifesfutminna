import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listServiceRequestsForActor } from "@/modules/services/service-requests.service";

import { reviewServiceRequestAction } from "@/app/admin/actions";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { RowActionGroupLabel, RowActionMenu } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";

const STATUSES = ["UNDER_REVIEW", "APPROVED", "DECLINED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "ARCHIVED"] as const;

export default async function AdminServices({
  searchParams,
}: {
  searchParams: Promise<{ updated?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["services:manage", "services:review"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have service request access.</p>;
  }
  const { updated, error } = await searchParams;
  const requests = await listServiceRequestsForActor(actor);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Service requests"
        description="External service requests reviewed by authorised administrators across both campuses."
        actions={<ExportLinks type="services" />}
      />
      {updated ? <Notice tone="success">Service request updated.</Notice> : null}
      {error ? <Notice tone="error">Action failed ({error}).</Notice> : null}

      {requests.length === 0 ? <EmptyState message="No service requests in your scope." /> : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[1080px]">
              <thead>
                <tr><th>Requester</th><th>Service</th><th>Request</th><th>Event</th><th>Contact</th><th>Status</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {requests.map((request) => (
                  <ClickableTableRow key={`${request.campusKey}:${request.id}`} href={`${base}/services/${request.id}?campus=${request.campusKey}`}>

                    <td className="max-w-[15rem]">
                      <Link href={`${base}/services/${request.id}?campus=${request.campusKey}`} className="block truncate font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]" title={request.requesterName}>{request.requesterName}</Link>
                    </td>
                    <td className="max-w-[14rem]">
                      <span className="block truncate" title={`${request.serviceType.name}${request.serviceType.unit ? ` · ${request.serviceType.unit.name} (${request.serviceType.unit.campus.key})` : ""}`}>
                        {request.serviceType.name}
                        {request.serviceType.unit ? <span className="text-[var(--app-text-muted)]"> · {request.serviceType.unit.name}</span> : null}
                      </span>
                    </td>
                    <td className="max-w-[22rem]">
                      <span className="block truncate text-[var(--app-text-muted)]" title={request.details}>{request.details}</span>
                    </td>
                    <td className="whitespace-nowrap text-[var(--app-text-muted)]">
                      {request.eventDateTime ? request.eventDateTime.toISOString().slice(0, 16).replace("T", " ") : "—"}
                    </td>
                    <td className="max-w-[16rem]">
                      <span className="block truncate" title={`${request.requesterEmail}${request.requesterPhone ? ` · ${request.requesterPhone}` : ""}${request.externalOrg ? ` · ${request.externalOrg}` : ""}`}>
                        {request.requesterEmail}
                        {request.requesterPhone ? <span className="text-[var(--app-text-muted)]"> · {request.requesterPhone}</span> : null}
                      </span>
                    </td>
                    <td><StatusBadge status={request.status} /></td>
                  <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${request.requesterName}`}>
                        <RowActionGroupLabel>Review request</RowActionGroupLabel>
                        <form action={reviewServiceRequestAction} className="space-y-2 p-1.5">
                          <input type="hidden" name="requestId" value={request.id} />
                          <input type="hidden" name="campusKey" value={request.campusKey ?? ""} />
                          <label className="field-label text-xs">Status
                            <select name="status" required defaultValue={request.status} className="field mt-1 text-xs">
                              {STATUSES.map((status) => <option key={status} value={status}>{status.toLowerCase().replaceAll("_", " ")}</option>)}
                            </select>
                          </label>
                          <label className="field-label text-xs">Decision note
                            <input name="note" placeholder="Optional note" className="field mt-1 text-xs" />
                          </label>
                          <PendingButton label="Update request" pendingLabel="Updating…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                            <Icon name="check" className="h-4 w-4" /> Update request
                          </PendingButton>
                        </form>
                      </RowActionMenu>
                    </td>
                    </ClickableTableRow>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
