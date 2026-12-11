import { getWorkspaceActor } from "@/lib/auth/workspace";
import { Card, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { can, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { listAccountDeletionRequests } from "@/modules/members/account-deletion.service";
import { reviewAccountDeletionAction } from "@/app/admin/actions";
import { PendingButton } from "@/components/PendingButton";
import { RowActionGroupLabel, RowActionMenu, RowActionNote, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";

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

  const requests = await listAccountDeletionRequests(actor, actor.isSuperAdmin ? actor.campusKey : undefined);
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
          <div className="app-table-wrap">
            <table className="app-table min-w-[1000px]">
              <thead>
                <tr><th>Member</th><th>Campus</th><th>Level</th><th>Department</th><th>Contact</th><th>Requested</th><th>Status</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {pending.map((request) => (
                  <tr key={request.id}>

                    <td className="max-w-[14rem]"><span className="block truncate font-semibold text-[var(--app-text)]" title={request.user.name}>{request.user.name}</span></td>
                    <td>{request.user.campus?.name ?? "Not set"}</td>
                    <td>{request.user.academicLevel ? `${request.user.academicLevel}L` : "Not set"}</td>
                    <td className="max-w-[13rem]"><span className="block truncate">{request.user.department ?? "Not set"}</span></td>
                    <td className="max-w-[18rem]"><span className="block truncate" title={`${request.user.email}${request.user.phone ? ` · ${request.user.phone}` : ""}`}>{request.user.email}{request.user.phone ? <span className="text-[var(--app-text-muted)]"> · {request.user.phone}</span> : null}</span></td>
                    <td className="whitespace-nowrap text-[var(--app-text-muted)]">{request.requestedAt.toLocaleDateString("en-NG")}</td>
                    <td><StatusBadge status={request.status} /></td>
                  <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${request.user.name}`}>
                        {request.reason ? <RowActionNote>{request.reason}</RowActionNote> : null}
                        {request.userId === actor.id ? (
                          <RowActionNote>This is your own request. Another authorized administrator must review it.</RowActionNote>
                        ) : (
                          <>
                            <RowActionGroupLabel>Review</RowActionGroupLabel>
                            <form action={reviewAccountDeletionAction} className="space-y-2 p-1.5">
                              <input type="hidden" name="requestId" value={request.id} />
                              <input type="hidden" name="campusKey" value={(request as { campusKey?: string }).campusKey ?? request.user.campus?.key ?? ""} />
                              <input type="hidden" name="decision" value="APPROVED" />
                              <input name="note" placeholder="Decision note (optional)" className="field text-xs" />
                              <PendingButton label="Approve deletion" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-danger w-full justify-start">
                                <Icon name="trash" className="h-4 w-4" /> Approve deletion
                              </PendingButton>
                            </form>
                            <RowActionSeparator />
                            <form action={reviewAccountDeletionAction} className="space-y-2 p-1.5">
                              <input type="hidden" name="requestId" value={request.id} />
                              <input type="hidden" name="campusKey" value={(request as { campusKey?: string }).campusKey ?? request.user.campus?.key ?? ""} />
                              <input type="hidden" name="decision" value="REJECTED" />
                              <input name="note" placeholder="Reason for rejection (optional)" className="field text-xs" />
                              <PendingButton label="Reject request" pendingLabel="Rejecting…" variant="plain" className="app-menu-item w-full justify-start">
                                <Icon name="close" className="h-4 w-4" /> Reject request
                              </PendingButton>
                            </form>
                          </>
                        )}
                      </RowActionMenu>
                    </td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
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
