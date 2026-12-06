import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, canPurge } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { PendingButton } from "@/components/PendingButton";
import { clearAuditLogsAction } from "@/app/admin/actions";
import { BULK_CLEANUP_CONFIRMATION } from "@/modules/system/bulk-cleanup.service";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ cleared?: string; clearError?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const query = await searchParams;
  const system = can(actor, "audit:read", {});
  const campusIds = actor.assignments
    .filter((a) => a.scopeType === "CAMPUS" && a.campusId && a.permissions.includes("audit:read"))
    .map((a) => a.campusId as string);
  if (!system && campusIds.length === 0) {
    return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have audit access.</p>;
  }

  const logs = await prisma.auditLog.findMany({
    where: system ? {} : { actor: { campusId: { in: campusIds.length ? campusIds : ["none"] } } },
    include: { actor: { select: { name: true, email: true } } },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Governance"
        title="Audit log"
        description="Sensitive administrative actions are recorded with actor, scope and before/after data."
        actions={<ExportLinks type="audit" />}
      />
      {query.cleared ? <Notice tone="success">Audit history cleared. The cleanup itself was recorded as a new audit entry.</Notice> : null}
      {query.clearError ? <Notice tone="error">Audit history could not be cleared ({query.clearError}).</Notice> : null}

      {canPurge(actor) ? (
        <Card title="Clear audit history" description="Super Administrator only. This permanently removes every audit entry, then writes one new entry recording the cleanup.">
          <form action={clearAuditLogsAction} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="field-label">
              Reason
              <input name="reason" required placeholder="Why is the audit history being cleared?" className="field" />
            </label>
            <label className="field-label">
              Type {BULK_CLEANUP_CONFIRMATION} to confirm
              <input name="confirmation" required autoComplete="off" spellCheck={false} placeholder={BULK_CLEANUP_CONFIRMATION} className="field font-mono" />
            </label>
            <PendingButton label="Clear all audit logs" pendingLabel="Clearing…" variant="danger" />
          </form>
        </Card>
      ) : null}

      {logs.length === 0 ? <EmptyState message="No audit entries in your scope." /> : (
        <Card title={`Recent entries (${logs.length})`}>
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-2">When</th>
                  <th className="p-2">Actor</th>
                  <th className="p-2">Action</th>
                  <th className="p-2">Entity</th>
                  <th className="p-2">Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {logs.map((log) => (
                  <tr key={log.id}>
                    <td className="p-2 text-xs">{log.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td className="p-2 text-xs">{log.actor?.name ?? log.actorLabel ?? log.actorType}</td>
                    <td className="p-2 font-mono text-xs">{log.action}</td>
                    <td className="p-2 text-xs">{log.entityType}{log.entityId ? `:${log.entityId.slice(0, 8)}` : ""}</td>
                    <td className="p-2 text-xs">{log.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
