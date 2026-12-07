import { getWorkspaceActor } from "@/lib/auth/workspace";
import { Card, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { can, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listAccountDeletionRequests } from "@/modules/members/account-deletion.service";
import { reviewAccountDeletionAction } from "@/app/admin/actions";
import { PendingButton } from "@/components/PendingButton";

export default async function AccountDeletionRequestsPage({
  searchParams,
}: {
  searchParams: Promise<{ decided?: string; cleanup?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const { decided, cleanup, error } = await searchParams;
  const allowed = hasPermissionAssignment(actor, ["accounts:deletion.review"]) || can(actor, "system:manage", {});
  if (!allowed) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have account deletion review access.</p>;
  }

  const requests = await listAccountDeletionRequests(actor);
  const pending = requests.filter((request) => request.status === "PENDING");
  const history = requests.filter((request) => request.status !== "PENDING");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Governance"
        title="Account deletion requests"
        description="Members request deletion; an authorized administrator reviews it. Accounts are never deleted immediately."
      />
      {decided ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Request reviewed.</p> : null}
      {cleanup ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
          The account was anonymised, but Cloudinary cleanup is still pending. A durable retry job is queued; retry it from Cleanup &amp; health.
        </p>
      ) : null}
      {error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error === "SELF_REVIEW_FORBIDDEN" ? "You cannot review your own deletion request." : "That review could not be completed. Check your permission and try again."}
        </p>
      ) : null}

      <Card title={`Pending requests (${pending.length})`} description="Approval anonymises the member's personal details and preserves required historical records.">
        {pending.length === 0 ? (
          <EmptyState message="No pending deletion requests." />
        ) : (
          <ul className="space-y-4">
            {pending.map((request) => (
              <li key={request.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{request.user.name}</p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {request.user.campus?.name ?? "Campus not set"} · {request.user.academicLevel ? `${request.user.academicLevel}L` : "Level not set"} · {request.user.department ?? "Department not set"}
                    </p>
                    <p className="mt-1 text-xs text-slate-500">{request.user.email}{request.user.phone ? ` · ${request.user.phone}` : ""}</p>
                    <p className="mt-2 text-xs text-slate-400">Requested {request.requestedAt.toLocaleDateString("en-NG")}</p>
                    {request.reason ? <p className="mt-2 rounded-lg bg-slate-50 px-3 py-2 text-sm text-slate-600">{request.reason}</p> : null}
                  </div>
                  <StatusBadge status={request.status} />
                </div>
                {request.userId === actor.id ? (
                  <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
                    This is your own request. Another authorized administrator must review it.
                  </p>
                ) : (
                  <div className="mt-4 grid gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2">
                    <form action={reviewAccountDeletionAction} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="requestId" value={request.id} />
                      <input type="hidden" name="decision" value="APPROVED" />
                      <input name="note" placeholder="Decision note (optional)" className="field mt-0 w-52" />
                      <PendingButton label="Approve deletion" pendingLabel="Approving…" variant="danger" className="px-3 py-2 text-xs" />
                    </form>
                    <form action={reviewAccountDeletionAction} className="flex flex-wrap items-end gap-2">
                      <input type="hidden" name="requestId" value={request.id} />
                      <input type="hidden" name="decision" value="REJECTED" />
                      <input name="note" placeholder="Reason for rejection" className="field mt-0 w-52" />
                      <PendingButton label="Reject request" pendingLabel="Rejecting…" variant="secondary" className="px-3 py-2 text-xs" />
                    </form>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Decision history" description="Approved, rejected and withdrawn requests remain in the audit trail.">
        {history.length === 0 ? (
          <EmptyState message="No reviewed requests yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Member</th>
                  <th className="px-3 py-2.5">Requested</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Reviewed by</th>
                  <th className="px-3 py-2.5">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {history.map((request) => (
                  <tr key={request.id}>
                    <td className="px-3 py-3 font-medium text-slate-800">{request.user.name}</td>
                    <td className="px-3 py-3 text-xs text-slate-500">{request.requestedAt.toLocaleDateString("en-NG")}</td>
                    <td className="px-3 py-3"><StatusBadge status={request.status} /></td>
                    <td className="px-3 py-3 text-xs text-slate-500">{request.decidedBy?.name ?? "Member withdrawal"}</td>
                    <td className="px-3 py-3 text-xs text-slate-500">{request.decisionNote ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
