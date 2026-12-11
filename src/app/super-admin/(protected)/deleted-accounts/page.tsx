import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { findCampusRowsAcross } from "@/lib/db/cross-campus";
import { scopedCount, scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { Card, EmptyState, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { FilterBar, FilterChips, FilterResultCount, FilterSearch, FilterSelect, FilterSubmit } from "@/components/app/FilterBar";
import { filterHref } from "@/lib/filters";

export default async function DeletedAccountsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; campus?: string }>;
}) {
  await requireSuperAdmin();
  const { q, campus } = await searchParams;
  const scope = await superAdminCampusScope();

  const [users, campuses, pendingCleanup] = await Promise.all([
    scopedFindMany(
      scope,
      (db, _campusId, key) => db.user.findMany({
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
      }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))),
      { sort: (a, b) => (b.anonymizedAt?.getTime() ?? 0) - (a.anonymizedAt?.getTime() ?? 0), take: 200 },
    ),
    findCampusRowsAcross((db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } })).then((rows) => scope.key ? rows.filter((row) => row.key === scope.key) : rows),
    scopedCount(scope, (db) => db.accountDeletionRequest.count({
      where: { status: "APPROVED", cleanupCompletedAt: null },
    })),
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

      <FilterBar action="/super-admin/deleted-accounts">
        <FilterSearch name="q" defaultValue={q} placeholder="Search account reference" label="Search anonymised accounts" />
        <FilterSelect name="campus" label="Campus" defaultValue={campus ?? ""}>
          <option value="">All campuses</option>
          {campuses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </FilterSelect>
        <FilterSubmit />
        <FilterResultCount count={users.length} noun="records" />
      </FilterBar>
      <FilterChips
        items={[
          ...(q ? [{ key: "q", label: `Reference: ${q}`, href: filterHref("/super-admin/deleted-accounts", { q, campus }, { q: undefined }) }] : []),
          ...(campus ? [{ key: "campus", label: campuses.find((item) => item.id === campus)?.name ?? "Campus", href: filterHref("/super-admin/deleted-accounts", { q, campus }, { campus: undefined }) }] : []),
        ]}
        clearHref="/super-admin/deleted-accounts"
      />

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
                    <tr key={`${user.campusKey}:${user.id}`}>
                      <td className="px-3 py-3 font-mono text-xs text-[var(--app-text-muted)]">{user.id}</td>
                      <td className="px-3 py-3 font-medium text-[var(--app-text-secondary)]">{user.name}</td>
                      <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{user.campusKey} · {user.campus?.name ?? "—"}</td>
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
