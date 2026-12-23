import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { formatBytes, getStorageProvider, isStorageConfigured } from "@/lib/storage";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { RowActionExternalLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { storageUsageAction, deleteStoredFileAction } from "@/app/admin/actions";
import { getAssetCleanupSummary, listOrphanAssetCandidates } from "@/modules/files/asset-cleanup.service";
import { FilterBar, FilterChips, FilterResultCount, FilterSearch, FilterSelect } from "@/components/app/FilterBar";
import { filterHref } from "@/lib/filters";

export default async function StoragePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; visibility?: string; deleted?: string; error?: string }>;
}) {
  await requireSuperAdmin();
  const query = await searchParams;
  const scope = await superAdminCampusScope();

  let liveUsage: Awaited<ReturnType<ReturnType<typeof getStorageProvider>["usage"]>> | null = null;
  let liveError: string | null = null;
  if (isStorageConfigured()) {
    try {
      liveUsage = await getStorageProvider().usage();
    } catch {
      liveError = "Cloudinary usage could not be retrieved right now. Showing indexed and snapshot data only.";
    }
  }

  const where = {
    ...(query.category ? { category: query.category } : {}),
    ...(query.visibility ? { visibility: query.visibility as never } : {}),
    ...(query.q
      ? {
          OR: [
            { originalName: { contains: query.q, mode: "insensitive" as const } },
            { storageKey: { contains: query.q, mode: "insensitive" as const } },
            { owner: { name: { contains: query.q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };

  // Both campuses share one PostgreSQL database. Query the file table once and
  // filter by the selected campus; running it once per campus duplicated every
  // row that belongs to both campuses in the Super Admin list.
  const campusId = scope.key ? scope.owners[0]?.campusId : undefined;
  const fileWhere = campusId
    ? { AND: [where, { OR: [{ scopeCampusId: campusId }, { scopeCampusId: null }] }] }
    : where;
  const [usage, snapshots, total, byCategory, byVisibility, recent, cleanup, orphans, categoryRows] = await Promise.all([
    prisma.storageUsageSnapshot.findFirst({ orderBy: { capturedAt: "desc" } }),
    prisma.storageUsageSnapshot.findMany({ orderBy: { capturedAt: "desc" }, take: 8 }),
    prisma.storedFile.aggregate({ where: fileWhere, _sum: { sizeBytes: true }, _count: true }),
    prisma.storedFile.groupBy({ by: ["category"], where: fileWhere, _sum: { sizeBytes: true }, _count: true, orderBy: { category: "asc" } }),
    prisma.storedFile.groupBy({ by: ["visibility"], where: fileWhere, _sum: { sizeBytes: true }, _count: true, orderBy: { visibility: "asc" } }),
    prisma.storedFile.findMany({
      where: fileWhere,
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { owner: { select: { name: true } }, uploadedBy: { select: { name: true } }, campus: { select: { key: true } }, unit: { select: { name: true } }, program: { select: { title: true } }, announcement: { select: { title: true } } },
    }),
    getAssetCleanupSummary(prisma),
    listOrphanAssetCandidates(prisma),
    prisma.storedFile.findMany({ where: fileWhere, distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } }),
  ]);
  const recentOrphans = orphans.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime()).slice(0, 50);
  const categories = categoryRows.map((row) => ({ category: row.category }));

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Storage & infrastructure"
        title="Files and media"
        description="Cloudinary is billed in shared monthly credits across storage, bandwidth and transformations. Live provider usage is labelled separately from application-indexed metadata and stored snapshots."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportLinks type="files" params={{ q: query.q }} />
            <form action={storageUsageAction}>
              <input type="hidden" name="returnTo" value="/super-admin/system/storage" />
              <PendingButton label="Record snapshot" pendingLabel="Recording…" variant="secondary" />
            </form>
          </div>
        }
      />

      {query.deleted ? <Notice tone="success">File deleted after Cloudinary confirmed removal.</Notice> : null}
      {query.error ? <Notice tone="error">File deletion failed ({query.error}). The database record was retained so it can be retried.</Notice> : null}
      {liveError ? <Notice tone="info">{liveError}</Notice> : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <Stat label="Cloudinary storage" value={liveUsage ? formatBytes(liveUsage.storageBytes) : usage ? formatBytes(usage.storageBytes) : "Unavailable"} hint={liveUsage ? "Live provider API" : usage ? `Latest snapshot ${usage.capturedAt.toLocaleDateString("en-NG")}` : "No snapshot recorded"} />
        <Stat label="Bandwidth" value={liveUsage ? formatBytes(liveUsage.bandwidthBytes) : usage ? formatBytes(usage.bandwidthBytes) : "Unavailable"} hint="Current billing cycle" />
        <Stat label="Transformations" value={liveUsage ? liveUsage.transformations : usage ? usage.transformations : "Unavailable"} hint="Current billing cycle" />
        <Stat label="Indexed files" value={total._count} hint={formatBytes(total._sum.sizeBytes ?? 0)} />
        <Stat label="Cloudinary" value={<StatusBadge status={isStorageConfigured() ? "ACTIVE" : "DRAFT"} />} hint="Server-side credentials only" />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Cleanup pending" value={cleanup.pending} hint="Queued or retrying deletions" />
        <Stat label="Cleanup failed" value={cleanup.failed} hint="Provider deletion failures" />
        <Stat label="Cleanup complete" value={cleanup.succeeded} hint="Confirmed remote deletions" />
        <Stat label="Orphan candidates" value={recentOrphans.length} hint="Unreferenced over 24 hours" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="By category" description="Calculated from PostgreSQL file metadata, not from Cloudinary billing.">
          {byCategory.length === 0 ? <EmptyState message="No files indexed yet." /> : (
            <ul className="divide-y divide-[var(--app-border)] text-sm">
              {byCategory.map((row) => (
                <li key={row.category} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <span className="text-[var(--app-text-secondary)]">{row.category.replaceAll("_", " ").toLowerCase()}</span>
                  <span className="text-xs text-[var(--app-text-muted)]">{row._count} files · {formatBytes(row._sum.sizeBytes ?? 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Public and private" description="Private assets are streamed only after server-side access checks.">
          {byVisibility.length === 0 ? <EmptyState message="No files indexed yet." /> : (
            <ul className="divide-y divide-[var(--app-border)] text-sm">
              {byVisibility.map((row) => (
                <li key={row.visibility} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <StatusBadge status={row.visibility} />
                  <span className="text-xs text-[var(--app-text-muted)]">{row._count} files · {formatBytes(row._sum.sizeBytes ?? 0)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <FilterBar action="/super-admin/system/storage">
        <FilterSearch defaultValue={query.q} placeholder="Search filename, key or owner" label="Search stored files" />
        <FilterSelect name="category" label="File category" defaultValue={query.category ?? ""}>
          <option value="">All categories</option>
          {categories.map((row) => <option key={row.category} value={row.category}>{row.category.replaceAll("_", " ").toLowerCase()}</option>)}
        </FilterSelect>
        <FilterSelect name="visibility" label="File visibility" defaultValue={query.visibility ?? ""}>
          <option value="">All visibility</option>
          {["PUBLIC", "PRIVATE", "QUARANTINED"].map((value) => <option key={value} value={value}>{value}</option>)}
        </FilterSelect>
        <FilterResultCount count={recent.length} noun="files" />
      </FilterBar>
      <FilterChips
        items={[
          ...(query.q ? [{ key: "q", label: `Search: ${query.q}`, href: filterHref("/super-admin/system/storage", { q: query.q, category: query.category, visibility: query.visibility }, { q: undefined }) }] : []),
          ...(query.category ? [{ key: "category", label: query.category.replaceAll("_", " ").toLowerCase(), href: filterHref("/super-admin/system/storage", { q: query.q, category: query.category, visibility: query.visibility }, { category: undefined }) }] : []),
          ...(query.visibility ? [{ key: "visibility", label: query.visibility, href: filterHref("/super-admin/system/storage", { q: query.q, category: query.category, visibility: query.visibility }, { visibility: undefined }) }] : []),
        ]}
        clearHref="/super-admin/system/storage"
      />

      <Card title="Indexed assets" description="Ownership, related records and provider keys are stored in PostgreSQL. Deleting a file requires Cloudinary to confirm removal first.">
        {recent.length === 0 ? <EmptyState message="No files match this filter." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[980px]">
              <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
                <tr><th className="px-3 py-3">File</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Visibility</th><th className="px-3 py-3">Owner</th><th className="px-3 py-3">Reference</th><th className="px-3 py-3">Size</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {recent.map((file) => (
                  <tr key={file.id}>
                    <td className="px-3 py-3"><p className="max-w-56 truncate font-medium text-[var(--app-text-secondary)]">{file.originalName}</p><p className="text-[10px] text-[var(--app-text-muted)]">{file.mimeType} · {file.createdAt.toLocaleDateString("en-NG")}</p></td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{file.category.replaceAll("_", " ").toLowerCase()}</td>
                    <td className="px-3 py-3"><StatusBadge status={file.visibility} /></td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{file.owner?.name ?? "Unassigned"}{file.campus ? ` · ${file.campus.key}` : ""}{file.unit ? ` · ${file.unit.name}` : ""}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{file.program?.title ?? file.announcement?.title ?? "—"}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{formatBytes(file.sizeBytes)}</td>
                    <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${file.originalName}`}>
                        <RowActionExternalLink href={`/api/files/${file.id}`} icon="eye">Open file</RowActionExternalLink>
                        <RowActionSeparator />
                        <form action={deleteStoredFileAction} data-row-menu-keep-open>
                          <input type="hidden" name="fileId" value={file.id} />
                          <input type="hidden" name="campusKey" value={file.campus?.key ?? "GK"} />
                          <ConfirmSubmit label="Delete"
                            pendingLabel="Deleting…" confirmLabel="Delete file" title="Delete this file?" description={`“${file.originalName}” will be removed from Cloudinary only after the provider confirms deletion.`} className="app-menu-item app-menu-danger w-full justify-start" />
                        </form>
                      </RowActionMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Snapshot history" description="Application-recorded provider usage over time.">
        {snapshots.length === 0 ? <EmptyState message="No storage snapshots recorded." /> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {snapshots.map((snapshot) => (
              <li key={snapshot.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <span className="text-[var(--app-text-secondary)]">Provider-wide · {formatBytes(snapshot.storageBytes)} stored · {formatBytes(snapshot.bandwidthBytes)} bandwidth · {snapshot.transformations} transformations</span>
                <span className="text-xs text-[var(--app-text-muted)]">{snapshot.capturedAt.toLocaleString("en-NG")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
