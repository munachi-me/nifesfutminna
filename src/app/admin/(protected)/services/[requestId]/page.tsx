import Link from "next/link";
import { notFound } from "next/navigation";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getServiceRequestForActor } from "@/modules/services/service-requests.service";
import { Card, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { reviewServiceRequestAction } from "@/app/admin/actions";
import { normalizeCampusKey } from "@/lib/db/campus-constants";

const STATUSES = ["UNDER_REVIEW", "APPROVED", "DECLINED", "SCHEDULED", "IN_PROGRESS", "COMPLETED", "ARCHIVED"] as const;

export default async function ServiceRequestDetail({
  params,
  searchParams,
}: {
  params: Promise<{ requestId: string }>;
  searchParams: Promise<{ updated?: string; error?: string; campus?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { requestId } = await params;
  const { updated, error, campus } = await searchParams;
  const campusKey = normalizeCampusKey(campus);
  const request = await getServiceRequestForActor(actor, requestId, campusKey);
  if (!request) notFound();

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Operations"
        title={request.serviceType.name}
        description={`Submitted by ${request.requesterName}${request.externalOrg ? ` · ${request.externalOrg}` : ""}`}
        actions={<Link href={`${base}/services`} className="btn-secondary text-xs">All requests</Link>}
      />
      {updated ? <Notice tone="success">Service request updated.</Notice> : null}
      {error ? <Notice tone="error">That update could not be saved ({error}).</Notice> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Card title="Request">
          <dl className="space-y-2 text-sm">
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Status</dt><dd className="mt-1"><StatusBadge status={request.status} /></dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Unit</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.serviceType.unit?.name ?? "Not assigned"} · {request.serviceType.unit?.campus.key ?? "—"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Event</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.eventDateTime ? request.eventDateTime.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" }) : "Not specified"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Details</dt><dd className="mt-1 whitespace-pre-wrap text-[var(--app-text-secondary)]">{request.details}</dd></div>
          </dl>
        </Card>
        <Card title="Requester">
          <dl className="space-y-2 text-sm">
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Name</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.requesterName}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Email</dt><dd className="mt-1 break-all text-[var(--app-text-secondary)]">{request.requesterEmail}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Phone</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.requesterPhone ?? "Not provided"}</dd></div>
            <div><dt className="text-[10px] font-bold uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">Organisation</dt><dd className="mt-1 text-[var(--app-text-secondary)]">{request.externalOrg ?? "Not provided"}</dd></div>
          </dl>
        </Card>
      </div>
      <Card title="Update status">
        <form action={reviewServiceRequestAction} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_auto] sm:items-end">
          <input type="hidden" name="requestId" value={request.id} />
          <input type="hidden" name="campusKey" value={request.campusKey ?? ""} />
          <input type="hidden" name="returnTo" value={`${base}/services/${request.id}?campus=${request.campusKey}`} />
          <label className="field-label text-xs">Status
            <select name="status" required defaultValue={request.status} className="field mt-1 text-xs">
              {STATUSES.map((status) => <option key={status} value={status}>{status.toLowerCase().replaceAll("_", " ")}</option>)}
            </select>
          </label>
          <label className="field-label text-xs">Decision note
            <input name="note" placeholder="Optional note" className="field mt-1 text-xs" />
          </label>
          <PendingButton label="Update request" pendingLabel="Updating…" className="text-xs" />
        </form>
      </Card>
      <Card title="History">
        {request.history.length === 0 ? <p className="text-sm text-[var(--app-text-muted)]">No status history yet.</p> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {request.history.map((entry) => (
              <li key={entry.id} className="py-2 first:pt-0 last:pb-0">
                <p className="font-medium text-[var(--app-text-secondary)]">{entry.fromStatus ?? "Submitted"} → {entry.toStatus}</p>
                {entry.note ? <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{entry.note}</p> : null}
                <p className="mt-0.5 text-[10px] text-[var(--app-text-subtle)]">{entry.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
