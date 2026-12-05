import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { can } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";

export default async function DeletedAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; campus?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!can(actor, "system:manage", {})) return <Notice tone="error">Only the Super Administrator can inspect anonymised account records.</Notice>;
  const { q, campus } = await searchParams;

  const [users, campuses, pendingCleanup] = await Promise.all([
    prisma.user.findMany({
      where: {
        anonymizedAt: { not: null },
        ...(campus ? { campusId: campus } : {}),
        ...(q ? { id: { contains: q } } : {}),
      },
      include: {
        campus: true,
        accountDeletionRequests: {
          orderBy: { requestedAt: "desc" },
          take: 1,
          include: { assetDeletionJobs: true },
        },
      },
      orderBy: { anonymizedAt: "desc" },
      take: 200,
    }),
    prisma.campus.findMany({ orderBy: { name: "asc" } }),
    prisma.accountDeletionRequest.count({
      where: { status: "APPROVED", cleanupCompletedAt: null },
    }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="People & organization"
        title="Deleted accounts"
        description="Anonymised accounts are retained only where historical attendance, leadership or audit records require a stable reference. They never appear in active directories."
        actions={<ExportLinks type="deleted-members" params={{ q, campus }} />}
      />

      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Anonymised accounts" value={users.length} hint="Matching the current filter" />
        <Stat label="Awaiting asset cleanup" value={pendingCleanup} hint="Approved requests with unresolved Cloudinary jobs" />
        <Stat label="Active directories" value="Protected" hint="DEACTIVATED accounts are excluded server-side" />
      </div>

      <form action="/admin/deleted-accounts" className="surface-card rounded-2xl p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
          <label className="field-label">Account reference<input name="q" defaultValue={q ?? ""} placeholder="Account reference" className="field" /></label>
          <label className="field-label">Campus<select name="campus" defaultValue={campus ?? ""} className="field"><option value="">All campuses</option>{campuses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
          <div className="flex items-end"><button className="btn-primary">Filter</button></div>
        </div>
      </form>

      <Card title="Anonymised records" description="Display labels are neutral. No email, phone, gender, department, level or location is exposed here.">
        {users.length === 0 ? <EmptyState message="No anonymised accounts match this filter." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
                <tr><th className="px-3 py-3">Reference</th><th className="px-3 py-3">Label</th><th className="px-3 py-3">Campus</th><th className="px-3 py-3">Anonymised</th><th className="px-3 py-3">Cleanup</th><th className="px-3 py-3">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {users.map((user) => {
                  const request = user.accountDeletionRequests[0];
                  const failed = request?.assetDeletionJobs.filter((job) => job.status === "FAILED").length ?? 0;
                  const pending = request?.assetDeletionJobs.filter((job) => ["PENDING", "RUNNING"].includes(job.status)).length ?? 0;
                  return (
                    <tr key={user.id}>
                      <td className="px-3 py-3 font-mono text-xs text-[var(--app-text-muted)]">{user.id}</td>
                      <td className="px-3 py-3 font-medium text-[var(--app-text-secondary)]">{user.name}</td>
                      <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{user.campus?.name ?? "—"}</td>
                      <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{user.anonymizedAt?.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</td>
                      <td className="px-3 py-3 text-xs">
                        {failed > 0 ? <span className="font-semibold text-red-700">{failed} failed</span> : pending > 0 ? <span className="font-semibold text-amber-700">{pending} pending</span> : request?.cleanupCompletedAt ? <span className="text-emerald-700">Complete</span> : "No personal assets"}
                      </td>
                      <td className="px-3 py-3"><StatusBadge status={user.status} /></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
