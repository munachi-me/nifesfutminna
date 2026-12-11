import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { Card, EmptyState, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { RowActionMenu } from "@/components/RowActionMenu";
import { acknowledgeAlertAction } from "@/app/admin/actions";

export default async function AlertsPage() {
  await requireSuperAdmin();
  const scope = await superAdminCampusScope();

  const [open, acknowledged] = await Promise.all([
    scopedFindMany(
      scope,
      (db, _campusId, key) => db.adminAlert.findMany({ where: { acknowledgedAt: null }, orderBy: { createdAt: "desc" } }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))),
      { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime() },
    ),
    scopedFindMany(
      scope,
      (db, _campusId, key) => db.adminAlert.findMany({ where: { acknowledgedAt: { not: null } }, orderBy: { acknowledgedAt: "desc" }, take: 30 }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))),
      { sort: (a, b) => (b.acknowledgedAt?.getTime() ?? 0) - (a.acknowledgedAt?.getTime() ?? 0), take: 30 },
    ),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · security"
        title="Security and anomaly alerts"
        description="Operational signals that need a human decision. Acknowledging an alert records the review; it does not delete the underlying audit history."
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Unresolved" value={open.length} hint="Needs review" />
        <Stat label="Acknowledged" value={acknowledged.length} hint="Recent reviews" />
        <Stat label="Severity" value={open.some((alert) => /critical|high/i.test(alert.category)) ? "Attention" : "Normal"} hint="Based on category labels" />
      </div>

      <Card title={`Unresolved alerts (${open.length})`} description="Review each signal and acknowledge it once the relevant checks are complete.">
        {open.length === 0 ? <EmptyState message="No unresolved alerts." /> : (
          <ul className="space-y-3">
            {open.map((alert) => (
              <li key={`${alert.campusKey}:${alert.id}`} className="rounded-xl border border-[var(--app-border)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wide text-[var(--app-accent-text)]">{alert.campusKey} · {alert.category}</p>
                    <p className="mt-1 text-sm leading-6 text-[var(--app-text-secondary)]">{alert.message}</p>
                    <p className="mt-1 text-xs text-[var(--app-text-muted)]">{alert.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</p>
                  </div>
                  <RowActionMenu label={`Actions for ${alert.category} alert`}>
                    <form action={acknowledgeAlertAction} data-row-menu-keep-open>
                      <input type="hidden" name="alertId" value={alert.id} />
                      <input type="hidden" name="campusKey" value={alert.campusKey} />
                      <PendingButton label="Acknowledge" pendingLabel="Saving…" variant="plain" className="app-menu-item w-full justify-start" />
                    </form>
                  </RowActionMenu>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Recently acknowledged" description="A lightweight review trail; the audit log remains the source of truth.">
        {acknowledged.length === 0 ? <EmptyState message="No acknowledged alerts." /> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {acknowledged.map((alert) => (
              <li key={`${alert.campusKey}:${alert.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div>
                  <p className="font-medium text-[var(--app-text-secondary)]">{alert.message}</p>
                  <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{alert.category}</p>
                </div>
                <div className="text-right">
                  <StatusBadge status="RESOLVED" />
                  <p className="mt-1 text-xs text-[var(--app-text-muted)]">{alert.acknowledgedAt?.toLocaleDateString("en-NG")}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
