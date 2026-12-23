import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { scopedCount, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { Card, EmptyState, Notice, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { can } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { RowActionExternalLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { PendingButton } from "@/components/PendingButton";
import { retryCleanupAction, deleteStoredFileAction } from "@/app/admin/actions";
import {
  getAssetCleanupSummary,
  listAssetDeletionJobs,
  listOrphanAssetCandidates,
} from "@/modules/files/asset-cleanup.service";
import { formatBytes } from "@/lib/storage";

export default async function CleanupHealthPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; retried?: string; failed?: string; error?: string; deleted?: string }>;
}) {
  const actor = await requireSuperAdmin();
  if (!can(actor, "system:manage", {})) return <Notice tone="error">Only the Super Administrator can run reconciliation and cleanup.</Notice>;
  const query = await searchParams;
  const scope = await superAdminCampusScope();

  const [summaries, jobLists, orphanLists, failedEmails, awaitingCleanup, failedUploads, failedBackups] = await Promise.all([
    Promise.all(scope.owners.map(({ db }) => getAssetCleanupSummary(db))),
    Promise.all(scope.owners.map(async ({ db, key }) =>
      (await listAssetDeletionJobs({ status: query.status }, db)).map((row) => ({ ...row, campusKey: key })),
    )),
    Promise.all(scope.owners.map(async ({ db, key }) =>
      (await listOrphanAssetCandidates(db)).map((row) => ({ ...row, campusKey: key })),
    )),
    scopedCount(scope, (db) => db.emailDeliveryRecord.count({ where: { status: "FAILED" } })),
    scopedCount(scope, (db) => db.accountDeletionRequest.count({ where: { status: "APPROVED", cleanupCompletedAt: null } })),
    scopedCount(scope, (db) => db.storedFile.count({ where: { uploadStatus: { not: "COMPLETED" } } })),
    Promise.all(scope.owners.map(({ db }) => db.backupRun.count({ where: { status: "FAILED" } }).catch(() => 0))).then((counts) => counts.reduce((total, count) => total + count, 0)),
  ]);
  const summary = summaries.reduce(
    (total, row) => ({
      pending: total.pending + row.pending,
      failed: total.failed + row.failed,
      succeeded: total.succeeded + row.succeeded,
      skipped: total.skipped + row.skipped,
    }),
    { pending: 0, failed: 0, succeeded: 0, skipped: 0 },
  );
  const jobs = jobLists.flat().sort((a, b) => a.status.localeCompare(b.status) || b.requestedAt.getTime() - a.requestedAt.getTime()).slice(0, 100);
  const orphans = orphanLists.flat().sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).slice(0, 50);

  const health = [
    { label: "Failed email deliveries", value: failedEmails, href: "/super-admin/system/email?status=FAILED", action: "Inspect and retry" },
    { label: "Failed Cloudinary deletions", value: summary.failed, href: "/super-admin/system/cleanup?status=FAILED", action: "Retry cleanup" },
    { label: "Accounts awaiting cleanup", value: awaitingCleanup, href: "/super-admin/account-deletion-requests", action: "Inspect deletion requests" },
    { label: "Orphan asset candidates", value: orphans.length, href: "#orphans", action: "Review references before deleting" },
    { label: "Incomplete uploads", value: failedUploads, href: "/super-admin/system/storage", action: "Inspect storage records" },
    { label: "Failed backup jobs", value: failedBackups, href: "/super-admin/system/maintenance", action: "Inspect maintenance" },
  ];

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="System · reconciliation"
        title="Cleanup & health"
        description="Durable deletion jobs, provider failures and orphan candidates. No reconciliation action deletes data automatically; every retry and deletion is audited."
        actions={<ExportLinks type="cleanup-jobs" params={{ status: query.status }} />}
      />

      {query.retried ? <Notice tone="success">Cleanup retried: {query.retried} succeeded, {query.failed ?? "0"} failed.</Notice> : null}
      {query.deleted ? <Notice tone="success">File deleted after Cloudinary confirmed removal.</Notice> : null}
      {query.error ? <Notice tone="error">Operation failed ({query.error}).</Notice> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Pending cleanup" value={summary.pending} hint="Queued, running or retrying" />
        <Stat label="Failed cleanup" value={summary.failed} hint="Provider refused or unavailable" />
        <Stat label="Successful deletions" value={summary.succeeded} hint="Confirmed by Cloudinary" />
        <Stat label="Orphan candidates" value={orphans.length} hint="Unreferenced for more than 24 hours" />
      </div>

      <Card title="System health signals" description="Operational inconsistencies that ordinary users cannot see.">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {health.map((item) => (
            <Link key={item.label} href={item.href} className={`rounded-xl border p-3 transition hover:bg-[var(--app-brand-soft)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--app-brand-solid)] ${item.value > 0 ? "border-amber-300 bg-amber-50/40" : "border-[var(--app-border)]"}`}>
              <p className="text-xs font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">{item.label}</p>
              <p className={`mt-1 text-2xl font-bold ${item.value > 0 ? "text-amber-800" : "text-[var(--app-text)]"}`}>{item.value}</p>
              <p className="mt-1 text-xs text-[var(--app-text-muted)]">{item.value > 0 ? item.action : "No issue detected"}</p>
            </Link>
          ))}
        </div>
      </Card>

      <Card
        title="Cloudinary deletion jobs"
        description="A database file row is removed only after the provider confirms deletion. Retries are safe and idempotent."
        action={
          <div className="flex flex-wrap items-center gap-2">
            <form action="/super-admin/system/cleanup" method="get" className="flex items-center gap-2">
              <select name="status" defaultValue={query.status ?? ""} className="field mt-0 w-36 py-1.5 text-xs">
                <option value="">All jobs</option>
                {["PENDING", "FAILED", "SUCCEEDED", "RUNNING"].map((status) => <option key={status} value={status}>{status}</option>)}
              </select>
              <PendingButton label="Filter" pendingLabel="Filtering…" variant="secondary" className="text-xs" />
            </form>
            <form action={retryCleanupAction}>
              <PendingButton label="Retry all failed" pendingLabel="Retrying…" variant="secondary" className="text-xs" />
            </form>
          </div>
        }
      >
        {jobs.length === 0 ? <EmptyState message="No cleanup jobs match this filter." /> : (
          <div className="app-table-wrap">
            <table className="min-w-full text-sm">
              <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
                <tr><th className="px-3 py-3">File</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Status</th><th className="px-3 py-3">Attempts</th><th className="px-3 py-3">Error</th><th className="px-3 py-3">Requested</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {jobs.map((job) => (
                  <tr key={`${job.campusKey}:${job.id}`}>
                    <td className="px-3 py-3"><p className="max-w-56 truncate font-medium text-[var(--app-text-secondary)]">{job.originalName}</p><p className="font-mono text-[10px] text-[var(--app-text-subtle)]">{job.storageKey}</p><p className="text-[10px] text-[var(--app-text-subtle)]">{job.campusKey}</p></td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{job.category.replaceAll("_", " ").toLowerCase()}</td>
                    <td className="px-3 py-3"><StatusBadge status={job.status} /></td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{job.attempts}{job.nextRetryAt ? <span className="block text-[10px]">retry {job.nextRetryAt.toLocaleTimeString("en-NG", { timeStyle: "short" })}</span> : null}</td>
                    <td className="max-w-64 px-3 py-3 text-xs text-red-700">{job.lastError ?? "—"}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{job.requestedAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="app-action-cell">
                      {job.status === "FAILED" ? (
                        <RowActionMenu label={`Actions for ${job.originalName}`}>
                          <form action={retryCleanupAction} data-row-menu-keep-open>
                            <input type="hidden" name="jobId" value={job.id} />
                            <input type="hidden" name="campusKey" value={job.campusKey} />
                            <PendingButton label="Retry" pendingLabel="Retrying…" variant="plain" className="app-menu-item w-full justify-start" />
                          </form>
                        </RowActionMenu>
                      ) : job.status === "SUCCEEDED" ? <span className="text-xs text-emerald-700">Complete</span> : <span className="text-xs text-[var(--app-text-subtle)]">Waiting</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Orphan asset candidates" description="These files have no owner, announcement or program reference and are older than 24 hours. They are not deleted automatically; inspect the storage key first.">
        <div id="orphans" />
        {orphans.length === 0 ? <EmptyState message="No orphan candidates detected." /> : (
          <ul className="divide-y divide-[var(--app-border)]">
            {orphans.map((file) => (
              <li key={`${file.campusKey}:${file.id}`} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-[var(--app-text-secondary)]">{file.originalName}</p>
                  <p className="font-mono text-[10px] text-[var(--app-text-subtle)]">{file.storageKey}</p>
                  <p className="text-xs text-[var(--app-text-muted)]">{file.campusKey} · {file.category} · {formatBytes(file.sizeBytes)} · uploaded {file.createdAt.toLocaleDateString("en-NG")}</p>
                </div>
                <RowActionMenu label={`Actions for ${file.originalName}`}>
                  <RowActionExternalLink href={`/api/files/${file.id}`} icon="eye">Inspect</RowActionExternalLink>
                  <RowActionSeparator />
                  <form action={deleteStoredFileAction} data-row-menu-keep-open>
                    <input type="hidden" name="fileId" value={file.id} />
                    <input type="hidden" name="campusKey" value={file.campusKey} />
                    <input type="hidden" name="returnTo" value="/super-admin/system/cleanup" />
                    <ConfirmSubmit label="Delete"
                      pendingLabel="Deleting…" confirmLabel="Delete asset" title="Delete orphan candidate?" description="This removes the Cloudinary asset only after the provider confirms deletion. Check that no external workflow depends on it first." className="app-menu-item app-menu-danger w-full justify-start" />
                  </form>
                </RowActionMenu>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
