import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { scopedCount, scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { Card, EmptyState, Notice, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { RowActionMenu } from "@/components/RowActionMenu";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { clearEmailRecordsAction, retryEmailAction } from "@/app/admin/actions";
import { canPurge } from "@/lib/rbac/authorize";
import { BULK_CLEANUP_CONFIRMATION } from "@/modules/system/bulk-cleanup.service";
import { FilterBar, FilterChips, FilterResultCount, FilterSearch, FilterSelect } from "@/components/app/FilterBar";
import { filterHref } from "@/lib/filters";

function maskEmail(email: string): string {
  const [local = "", domain] = email.split("@");
  if (!domain) return "—";
  return `${local.slice(0, 2)}${"•".repeat(Math.max(2, Math.min(6, local.length - 2)))}@${domain}`;
}

const STATUSES = ["QUEUED", "SENDING", "RETRYING", "SENT", "FAILED", "SKIPPED"] as const;

export default async function EmailDeliveryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; retried?: string; error?: string; cleared?: string; clearError?: string }>;
}) {
  const actor = await requireSuperAdmin();
  const query = await searchParams;
  const scope = await superAdminCampusScope();

  const where = {
    ...(query.status ? { status: query.status } : {}),
    ...(query.q
      ? {
          OR: [
            { toEmail: { contains: query.q, mode: "insensitive" as const } },
            { subject: { contains: query.q, mode: "insensitive" as const } },
            { template: { contains: query.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [sent, failed, skipped, queued, recent, templateGroups] = await Promise.all([
    scopedCount(scope, (db) => db.emailDeliveryRecord.count({ where: { status: "SENT" } })),
    scopedCount(scope, (db) => db.emailDeliveryRecord.count({ where: { status: "FAILED" } })),
    scopedCount(scope, (db) => db.emailDeliveryRecord.count({ where: { status: "SKIPPED" } })),
    scopedCount(scope, (db) => db.emailDeliveryRecord.count({ where: { status: { in: ["QUEUED", "SENDING", "RETRYING"] } } })),
    scopedFindMany(
      scope,
      (db, _campusId, key) => db.emailDeliveryRecord.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))),
      { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 200 },
    ),
    Promise.all(scope.owners.map(({ db }) =>
      db.emailDeliveryRecord.groupBy({ by: ["template", "status"], _count: true, orderBy: { template: "asc" } }),
    )),
  ]);
  const templateMap = new Map<string, { template: string; status: string; _count: number }>();
  for (const row of templateGroups.flat()) {
    const key = `${row.template}:${row.status}`;
    const existing = templateMap.get(key);
    if (existing) existing._count += row._count;
    else templateMap.set(key, { ...row });
  }
  const templates = [...templateMap.values()].sort((a, b) => a.template.localeCompare(b.template));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Communications"
        title="Email delivery"
        description="Durable delivery records for Gmail SMTP. “Sent” means the provider accepted the message; Gmail does not return a confirmed mailbox-delivery receipt."
        actions={<ExportLinks type="emails" params={{ q: query.q, status: query.status }} />}
      />

      {query.retried ? <Notice tone="success">Email retried successfully.</Notice> : null}
      {query.error ? <Notice tone="error">Retry failed ({query.error}).</Notice> : null}
      {query.cleared ? <Notice tone="success">All email delivery records were cleared.</Notice> : null}
      {query.clearError ? <Notice tone="error">Email records could not be cleared ({query.clearError}).</Notice> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Provider" value={<StatusBadge status={isEmailConfigured() ? "ACTIVE" : "DRAFT"} />} hint="Gmail SMTP" />
        <Stat label="Accepted" value={sent} hint="Provider accepted the message" />
        <Stat label="Failed" value={failed} hint="After bounded automatic retries" />
        <Stat label="In flight" value={queued} hint="Queued, sending or retrying" />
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

      <FilterBar action="/super-admin/system/email">
        <FilterSearch defaultValue={query.q} placeholder="Search recipient, subject or template" label="Search email delivery records" />
        <FilterSelect name="status" label="Delivery status" defaultValue={query.status ?? ""}>
          <option value="">All statuses</option>
          {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
        </FilterSelect>
        <FilterResultCount count={recent.length} noun="records" />
      </FilterBar>

      <FilterChips
        items={[
          ...(query.q ? [{ key: "q", label: `Search: ${query.q}`, href: filterHref("/super-admin/system/email", { q: query.q, status: query.status }, { q: undefined }) }] : []),
          ...(query.status ? [{ key: "status", label: query.status, href: filterHref("/super-admin/system/email", { q: query.q, status: query.status }, { status: undefined }) }] : []),
        ]}
        clearHref="/super-admin/system/email"
      />

      <Card title="Delivery by template" description="Template-level success and failure counts.">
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

      <Card title="Delivery records" description="Recipient addresses are masked. Message bodies are stored only to support a controlled retry and are never shown here.">
        {recent.length === 0 ? <EmptyState message="No delivery records match this filter." /> : (
          <div
            data-email-delivery-scroll
            tabIndex={0}
            aria-label="Email delivery records. Scroll horizontally to see more columns."
            className="min-w-0 max-w-full overflow-x-auto overscroll-x-contain [contain:layout] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)]"
          >
            <table className="w-full min-w-[1080px] table-fixed text-sm">
              <colgroup>
                <col className="w-[14%]" />
                <col className="w-[21%]" />
                <col className="w-[8%]" />
                <col className="w-[8%]" />
                <col className="w-[7%]" />
                <col className="w-[22%]" />
                <col className="w-[12%]" />
                <col className="w-[8%]" />
              </colgroup>
              <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
                <tr><th className="whitespace-nowrap px-3 py-2.5">Recipient</th><th className="whitespace-nowrap px-3 py-2.5">Subject</th><th className="whitespace-nowrap px-3 py-2.5">Category</th><th className="whitespace-nowrap px-3 py-2.5">Status</th><th className="whitespace-nowrap px-3 py-2.5">Attempts</th><th className="whitespace-nowrap px-3 py-2.5">Provider detail</th><th className="whitespace-nowrap px-3 py-2.5">Created</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {recent.map((record) => (
                  <ClickableTableRow key={`${record.campusKey}:${record.id}`} href={`/super-admin/system/email/${record.id}?campusKey=${record.campusKey.toLowerCase()}`} className={record.status === "FAILED" ? "bg-red-50/40" : ""}>
                    <td className="truncate whitespace-nowrap px-3 py-2.5 text-[var(--app-text-secondary)]" title={record.toEmail}><span className="block">{maskEmail(record.toEmail)}</span><span className="text-[10px] text-[var(--app-text-subtle)]">{record.campusKey}</span></td>
                    <td className="px-3 py-2.5"><Link href={`/super-admin/system/email/${record.id}?campusKey=${record.campusKey.toLowerCase()}`} className="block truncate font-medium text-[var(--app-text-secondary)] hover:text-[var(--app-link)]" title={record.subject ?? undefined}>{record.subject ?? "—"}</Link><p className="truncate text-[10px] text-[var(--app-text-subtle)]" title={record.template}>{record.template}</p></td>
                    <td className="truncate whitespace-nowrap px-3 py-2.5 text-xs text-[var(--app-text-muted)]" title={record.category ?? undefined}>{record.category ?? "—"}</td>
                    <td className="whitespace-nowrap px-3 py-2.5"><StatusBadge status={record.status} /></td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-xs text-[var(--app-text-muted)]">{record.attempts}/{record.maxAttempts}</td>
                    <td className="px-3 py-2.5 text-xs text-[var(--app-text-muted)]"><p className="truncate" title={record.error ?? undefined}>{record.error ?? (record.acceptedAt ? `Accepted ${record.acceptedAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}` : "—")}</p></td>
                    <td className="truncate whitespace-nowrap px-3 py-2.5 text-xs text-[var(--app-text-muted)]" title={record.queuedAt.toISOString()}>{record.queuedAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="app-action-cell">
                      {record.status === "FAILED" || record.status === "SKIPPED" ? (
                        <RowActionMenu label={`Actions for ${record.subject ?? record.template}`}>
                          <form action={retryEmailAction} data-row-menu-keep-open>
                            <input type="hidden" name="returnTo" value="/super-admin/system/email" />
                            <input type="hidden" name="recordId" value={record.id} />
                            <input type="hidden" name="campusKey" value={record.campusKey} />
                            <PendingButton label="Retry" pendingLabel="Sending…" variant="plain" className="app-menu-item w-full justify-start" />
                          </form>
                        </RowActionMenu>
                      ) : record.status === "SENT" ? <span className="text-xs text-emerald-700">Accepted</span> : <span className="text-xs text-[var(--app-text-subtle)]">In flight</span>}
                    </td>
                  </ClickableTableRow>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      {canPurge(actor) ? (
        <details className="surface-card rounded-xl p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <span>
              <span className="text-sm font-semibold text-[var(--app-text)]">Clear email records</span>
              <span className="mt-0.5 block text-xs leading-5 text-[var(--app-text-muted)]">
                Super Administrator only. Permanently removes delivery records and retry state.
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-red-700 ring-1 ring-inset ring-red-200">
              Destructive
            </span>
          </summary>
          <form action={clearEmailRecordsAction} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="field-label">
              Reason
              <input name="reason" required placeholder="Why are email records being cleared?" className="field" />
            </label>
            <label className="field-label">
              Type {BULK_CLEANUP_CONFIRMATION}
              <input name="confirmation" required autoComplete="off" spellCheck={false} placeholder={BULK_CLEANUP_CONFIRMATION} className="field font-mono" />
            </label>
            <ConfirmSubmit
              label="Clear all email records"
              pendingLabel="Clearing…"
              confirmLabel="Clear all email records"
              title="Permanently clear all email records?"
              description="This removes sent-email records, retry state and provider responses. It cannot be undone. Export anything you need first."
              variant="danger"
              className="btn-danger px-3 py-2 text-xs"
            />
          </form>
        </details>
      ) : null}

    </div>
  );
}
