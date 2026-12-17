import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { findCampusRowsAcross } from "@/lib/db/cross-campus";
import { canPurge } from "@/lib/rbac/authorize";
import { Card, Notice, PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { bulkCleanupAction } from "@/app/admin/actions";
import {
  BULK_CLEANUP_CONFIRMATION,
  BULK_CLEANUP_DATASETS,
  previewBulkCleanupAcrossCampuses,
  type BulkCleanupDataset,
  type BulkCleanupFailure,
} from "@/modules/system/bulk-cleanup.service";

const DATASETS: Array<{ key: BulkCleanupDataset; label: string; description: string }> = [
  {
    key: "users",
    label: "Users and member records",
    description:
      "Accounts, sessions, memberships, applications, tags and leadership terms. Personal files are queued for storage deletion; organisation-owned files are kept.",
  },
  {
    key: "sessions",
    label: "Login sessions",
    description: "Better Auth login sessions for the selected campus and time range.",
  },
  {
    key: "auditLogs",
    label: "Audit logs",
    description: "Historical administrative audit entries. The cleanup entry itself is written after deletion.",
  },
  {
    key: "dcgGroups",
    label: "DCG groups",
    description: "DCG groups and memberships. Their linked programs and announcements are removed too.",
  },
  {
    key: "announcements",
    label: "Announcements",
    description: "Announcements in the selected scope. Attachments are queued for storage deletion.",
  },
  {
    key: "programs",
    label: "Programs",
    description: "Programs with registrations and attendance records. Attachments are queued; linked announcements are unlinked.",
  },
  {
    key: "notifications",
    label: "In-app notifications",
    description: "Member notification records in the selected scope.",
  },
  {
    key: "email",
    label: "Sent email records",
    description: "Email delivery records, including retry state and provider responses, in the selected scope.",
  },
  {
    key: "files",
    label: "Stored files",
    description: "File metadata in the selected scope. Cloudinary cleanup is queued and only confirmed deletions remove database rows.",
  },
];

const ERRORS: Record<BulkCleanupFailure, string> = {
  FORBIDDEN: "Only the Super Administrator can run bulk cleanup.",
  NO_DATASETS: "Select at least one data set.",
  REASON_REQUIRED: "Enter a reason for the cleanup.",
  CONFIRMATION_REQUIRED: `Type “${BULK_CLEANUP_CONFIRMATION}” exactly to confirm.`,
  INVALID_DATE: "One of the date/time filters is invalid.",
  INVALID_RANGE: "The start date/time must be before the end date/time.",
  INVALID_CAMPUS: "That campus was not found.",
};

function formatCount(value: number): string {
  return value.toLocaleString("en-NG");
}

export default async function BulkCleanupPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; from?: string; to?: string; dataset?: string; done?: string; error?: string }>;
}) {
  const actor = await requireSuperAdmin();
  if (!canPurge(actor)) {
    return (
      <div className="space-y-5">
        <PageHeader eyebrow="System · destructive" title="Bulk cleanup" description="Super Administrator only." />
        <Notice tone="error">Only the Super Administrator can permanently clear operational data.</Notice>
      </div>
    );
  }

  const params = await searchParams;
  const campusKey = params.campus?.trim().toUpperCase() ?? "";
  const from = params.from ?? "";
  const to = params.to ?? "";
  const preselected = new Set((params.dataset ?? "").split(",").filter(Boolean));
  const datasetHref = (dataset: BulkCleanupDataset) => {
    const query = new URLSearchParams();
    if (campusKey) query.set("campus", campusKey);
    if (from) query.set("from", from);
    if (to) query.set("to", to);
    query.set("dataset", dataset);
    return `/super-admin/system/data-cleanup?${query.toString()}#delete-selected`;
  };
  const [campuses, preview] = await Promise.all([
    findCampusRowsAcross((db) => db.campus.findMany({ orderBy: { sortOrder: "asc" }, select: { key: true, name: true } })),
    previewBulkCleanupAcrossCampuses({ campusKey, from, to }),
  ]);
  const counts = preview.ok ? preview.counts : null;
  const total = counts ? BULK_CLEANUP_DATASETS.reduce((sum, key) => sum + counts[key], 0) : 0;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · destructive"
        title="Bulk cleanup"
        description="Preview and permanently clear operational records by campus and creation time. Every deletion is written to the audit log."
      />

      {params.done ? <Notice tone="success">{params.done}</Notice> : null}
      {params.error ? (
        <Notice tone="error">{ERRORS[params.error as BulkCleanupFailure] ?? "Bulk cleanup failed."}</Notice>
      ) : null}
      {preview.ok ? null : <Notice tone="error">{ERRORS[preview.reason]}</Notice>}

      <Card
        title="Filter preview"
        description="Dates use each record’s creation time. A campus filter applies only to records that belong to that campus. Empty filters match every record in the selected data sets."
      >
        <form method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:items-end">
          <label className="field-label">
            Campus
            <select name="campus" defaultValue={campusKey} className="field">
              <option value="">Both campuses / all records</option>
              {campuses.map((campus) => (
                <option key={campus.key} value={campus.key}>
                  {campus.key} · {campus.name}
                </option>
              ))}
            </select>
          </label>
          <label className="field-label">
            Created from
            <input type="datetime-local" name="from" defaultValue={from} className="field" />
          </label>
          <label className="field-label">
            Created until
            <input type="datetime-local" name="to" defaultValue={to} className="field" />
          </label>
          <PendingButton label="Update preview" pendingLabel="Updating…" variant="secondary" />
        </form>
        <p className="mt-3 text-xs text-[var(--app-text-muted)]">
          {counts
            ? `${formatCount(total)} matching record${total === 1 ? "" : "s"} across the selected data sets.`
            : "Correct the filters to see matching counts."}
        </p>
      </Card>

      {preview.ok && counts ? (
        <>
          <Card title="Matching records" description="Counts are calculated with the same filters used by the destructive action.">
            <ul className="divide-y divide-[var(--app-border)]">
              {DATASETS.map((dataset) => (
                <li key={dataset.key} className="flex flex-wrap items-start justify-between gap-3 py-3 first:pt-0 last:pb-0">
                  <div className="max-w-3xl">
                    <p className="text-sm font-semibold text-[var(--app-text)]">{dataset.label}</p>
                    <p className="mt-0.5 text-xs leading-5 text-[var(--app-text-muted)]">{dataset.description}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-[var(--app-surface-muted)] px-2.5 py-1 text-xs font-bold text-[var(--app-text-secondary)]">
                      {formatCount(counts[dataset.key])}
                    </span>
                    <Link href={datasetHref(dataset.key)} className="app-link-danger text-xs">
                      Clear this data set →
                    </Link>
                  </div>
                </li>
              ))}
            </ul>
          </Card>

          <div className="rounded-xl border border-red-300 bg-red-50 p-4 text-sm leading-6 text-red-900">
            <p className="font-bold">This action is permanent.</p>
            <p className="mt-1">
              Export anything you need first. Users cannot sign in after their account is removed, and deleted audit history cannot be
              restored. Storage cleanup runs through Cloudinary deletion jobs; database file rows are removed only after the provider confirms
              deletion.
            </p>
          </div>

          <div id="delete-selected">
          <Card title="Delete selected records" description="The server re-checks Super Administrator authority, the filters and the confirmation phrase.">
            <form action={bulkCleanupAction} className="space-y-5">
              <input type="hidden" name="campus" value={campusKey} />
              <input type="hidden" name="from" value={from} />
              <input type="hidden" name="to" value={to} />

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/60 p-3 text-sm font-semibold text-red-900 sm:col-span-2">
                  <input type="checkbox" name="selectAll" value="1" className="mt-0.5 h-4 w-4" />
                  <span>
                    Select every data set
                    <span className="mt-0.5 block text-xs font-normal text-red-800">
                      Clears all categories below that match the campus and date filters.
                    </span>
                  </span>
                </label>
                {DATASETS.map((dataset) => (
                  <label key={dataset.key} className="flex items-start gap-3 rounded-xl border border-[var(--app-border)] p-3 text-sm">
                    <input type="checkbox" name="dataset" value={dataset.key} defaultChecked={preselected.has(dataset.key)} className="mt-0.5 h-4 w-4" />
                    <span>
                      {dataset.label}
                      <span className="mt-0.5 block text-xs text-[var(--app-text-muted)]">
                        {formatCount(counts[dataset.key])} matching
                      </span>
                    </span>
                  </label>
                ))}
              </div>

              <label className="field-label">
                Reason
                <textarea name="reason" required rows={3} placeholder="Why is this data being cleared?" className="field" />
              </label>

              <label className="field-label">
                Type {BULK_CLEANUP_CONFIRMATION} to confirm
                <input
                  name="confirmation"
                  required
                  autoComplete="off"
                  spellCheck={false}
                  placeholder={BULK_CLEANUP_CONFIRMATION}
                  className="field font-mono"
                />
              </label>

              <div className="flex flex-wrap items-center gap-3">
                <ConfirmSubmit
                  label="Permanently delete selected data"
                  pendingLabel="Deleting…"
                  confirmLabel="Permanently delete"
                  title="Permanently delete the selected data?"
                  description="This cannot be undone. The server re-checks your Super Administrator authority, the filters and the confirmation phrase before deleting. Export anything you need first."
                  variant="danger"
                  className="btn-danger px-3.5 py-2 text-sm"
                />
                <span className="text-xs text-[var(--app-text-muted)]">Requires the exact confirmation phrase.</span>
              </div>
            </form>
          </Card>
          </div>
        </>
      ) : null}
    </div>
  );
}
