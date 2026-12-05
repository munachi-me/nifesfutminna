import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";

function maskEmail(email: string): string {
  const [local = "", domain] = email.split("@");
  if (!domain) return "—";
  return `${local.slice(0, 2)}${"•".repeat(Math.max(2, Math.min(6, local.length - 2)))}@${domain}`;
}

export default async function EmailDeliveryPage() {
  const actor = await getAdminActor();
  if (!actor) return null;

  const [sent, failed, skipped, recent, templates] = await Promise.all([
    prisma.emailDeliveryRecord.count({ where: { status: "SENT" } }),
    prisma.emailDeliveryRecord.count({ where: { status: "FAILED" } }),
    prisma.emailDeliveryRecord.count({ where: { status: "SKIPPED" } }),
    prisma.emailDeliveryRecord.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
    prisma.emailDeliveryRecord.groupBy({ by: ["template", "status"], _count: true, orderBy: { template: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · integrations"
        title="Email delivery"
        description="Gmail SMTP is the initial provider behind a replaceable notification service. Credentials stay server-side and message content is never logged."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Provider" value={<StatusBadge status={isEmailConfigured() ? "ACTIVE" : "DRAFT"} />} hint="Gmail SMTP" />
        <Stat label="Sent" value={sent} hint="Delivery records" />
        <Stat label="Failed" value={failed} hint="After bounded retries" />
        <Stat label="Skipped" value={skipped} hint="Provider not configured" />
      </div>

      {!isEmailConfigured() ? (
        <Card title="Configuration required" description="No email will be sent until the provider is configured.">
          <p className="text-sm leading-6 text-[var(--app-text-muted)]">
            Set <code className="rounded bg-[var(--app-surface-muted)] px-1.5 py-0.5 text-xs">SMTP_HOST</code>,{" "}
            <code className="rounded bg-[var(--app-surface-muted)] px-1.5 py-0.5 text-xs">SMTP_PORT</code>,{" "}
            <code className="rounded bg-[var(--app-surface-muted)] px-1.5 py-0.5 text-xs">SMTP_USER</code>,{" "}
            <code className="rounded bg-[var(--app-surface-muted)] px-1.5 py-0.5 text-xs">SMTP_PASSWORD</code> and{" "}
            <code className="rounded bg-[var(--app-surface-muted)] px-1.5 py-0.5 text-xs">EMAIL_FROM</code>. Use a Gmail App Password, never the normal account password.
          </p>
        </Card>
      ) : null}

      <Card title="Delivery by template" description="A quick view of which notification templates are succeeding or failing.">
        {templates.length === 0 ? <EmptyState message="No delivery records yet." /> : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {templates.map((row) => (
              <div key={`${row.template}-${row.status}`} className="rounded-xl border border-[var(--app-border)] p-3">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-medium text-[var(--app-text-secondary)]">{row.template}</p>
                  <StatusBadge status={row.status} />
                </div>
                <p className="mt-1 text-xs text-[var(--app-text-muted)]">{row._count} records</p>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Recent delivery records" description="Recipient addresses are masked in the interface.">
        {recent.length === 0 ? <EmptyState message="No delivery records yet." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
                <tr><th className="px-3 py-3">Recipient</th><th className="px-3 py-3">Template</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Attempts</th><th className="px-3 py-3">Detail</th><th className="px-3 py-3">Created</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {recent.map((record) => (
                  <tr key={record.id}>
                    <td className="px-3 py-3 text-[var(--app-text-secondary)]">{maskEmail(record.toEmail)}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{record.template}</td>
                    <td className="px-3 py-3"><StatusBadge status={record.status} /></td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{record.attempts}</td>
                    <td className="max-w-56 truncate px-3 py-3 text-xs text-[var(--app-text-muted)]">{record.error ?? "—"}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{record.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</td>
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
