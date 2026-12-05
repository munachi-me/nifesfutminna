import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { formatBytes, isStorageConfigured } from "@/lib/storage";
import { PendingButton } from "@/components/PendingButton";
import { storageUsageAction } from "@/app/admin/actions";

export default async function StoragePage() {
  const actor = await getAdminActor();
  if (!actor) return null;

  const [usage, snapshots, total, byCategory, byVisibility, recent] = await Promise.all([
    prisma.storageUsageSnapshot.findFirst({ orderBy: { capturedAt: "desc" } }),
    prisma.storageUsageSnapshot.findMany({ orderBy: { capturedAt: "desc" }, take: 8 }),
    prisma.storedFile.aggregate({ _sum: { sizeBytes: true }, _count: true }),
    prisma.storedFile.groupBy({ by: ["category"], _sum: { sizeBytes: true }, _count: true, orderBy: { category: "asc" } }),
    prisma.storedFile.groupBy({ by: ["visibility"], _sum: { sizeBytes: true }, _count: true, orderBy: { visibility: "asc" } }),
    prisma.storedFile.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { owner: { select: { name: true } }, uploadedBy: { select: { name: true } }, campus: { select: { key: true } }, unit: { select: { name: true } } },
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · storage"
        title="Storage usage"
        description="Cloudinary-backed file metadata and usage snapshots. The provider's monthly credits are shared across storage, bandwidth and transformations, so this page reports recorded usage rather than a guaranteed quota."
        actions={
          <form action={storageUsageAction}>
            <PendingButton label="Record snapshot" pendingLabel="Recording…" variant="secondary" />
          </form>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Recorded storage" value={usage ? formatBytes(usage.storageBytes) : "No snapshot"} hint={usage ? usage.capturedAt.toLocaleString("en-NG") : "Run a snapshot"} />
        <Stat label="Indexed files" value={total._count} hint={formatBytes(total._sum.sizeBytes ?? 0)} />
        <Stat label="Cloudinary" value={<StatusBadge status={isStorageConfigured() ? "ACTIVE" : "DRAFT"} />} hint="Server-side configuration only" />
        <Stat label="Transformations" value={usage?.transformations ?? "—"} hint="From the latest snapshot" />
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="By category" description="Where stored bytes are used.">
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

        <Card title="Public and private" description="Private documents require authenticated access.">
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

      <Card title="Recent files" description="Ownership and scope are stored in PostgreSQL; the provider key is never treated as authorization.">
        {recent.length === 0 ? <EmptyState message="No files uploaded yet." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
                <tr><th className="px-3 py-3">File</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Visibility</th><th className="px-3 py-3">Owner</th><th className="px-3 py-3">Size</th><th className="px-3 py-3">Uploaded</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {recent.map((file) => (
                  <tr key={file.id}>
                    <td className="px-3 py-3"><p className="max-w-64 truncate font-medium text-[var(--app-text-secondary)]">{file.originalName}</p><p className="text-xs text-[var(--app-text-muted)]">{file.mimeType}</p></td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{file.category.replaceAll("_", " ").toLowerCase()}</td>
                    <td className="px-3 py-3"><StatusBadge status={file.visibility} /></td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{file.owner?.name ?? "Unassigned"}{file.campus ? ` · ${file.campus.key}` : ""}{file.unit ? ` · ${file.unit.name}` : ""}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{formatBytes(file.sizeBytes)}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{file.createdAt.toLocaleDateString("en-NG")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Snapshot history" description="Recorded provider usage over time.">
        {snapshots.length === 0 ? <EmptyState message="No storage snapshots recorded." /> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {snapshots.map((snapshot) => (
              <li key={snapshot.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <span className="text-[var(--app-text-secondary)]">{formatBytes(snapshot.storageBytes)} stored · {formatBytes(snapshot.bandwidthBytes)} bandwidth · {snapshot.transformations} transformations</span>
                <span className="text-xs text-[var(--app-text-muted)]">{snapshot.capturedAt.toLocaleString("en-NG")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
