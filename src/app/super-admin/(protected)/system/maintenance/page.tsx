import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { countAcross, findManyAcross } from "@/lib/db/cross-campus";
import { scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { reconcileFybAction, storageUsageAction } from "@/app/admin/actions";

export default async function MaintenancePage() {
  await requireSuperAdmin();

  const [orphanedFamilyPhotos, familyForums, fybFamilies, storageSnapshots, recentErrors] = await Promise.all([
    countAcross((db) => db.user.count({ where: { photoFileId: null, image: { not: null } } })),
    countAcross((db) => db.familyIdentity.count()),
    findManyAcross((db) => db.campusFamily.findMany({
      where: { isActive: true, academicLevel: "500" },
      include: {
        identity: true,
        campus: { select: { key: true } },
        headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
      },
    })),
    countAcross((db) => db.storageUsageSnapshot.count()),
    scopedFindMany(
      await superAdminCampusScope(),
      (db, _campusId, key) => db.emailDeliveryRecord.findMany({ where: { status: "FAILED" }, orderBy: { createdAt: "desc" }, take: 5 }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))),
      { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 5 },
    ),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · operations"
        title="Maintenance and reconciliation"
        description="Safe, explicit maintenance tools. Each action is permission-checked on the server and recorded in the audit log."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Forums" value={familyForums} hint="Each has a GK and Bosso group" />
        <Stat label="500L forum groups" value={fybFamilies.length} hint="GK and Bosso; the Family LC carries FYB Cord" />
        <Stat label="Storage snapshots" value={storageSnapshots} />
        <Stat label="Photo fallback records" value={orphanedFamilyPhotos} hint="Legacy image field without file metadata" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="FYB Cord reconciliation" description="Ensures the 500L Family LC carries the FYB Cord dual designation without creating a second person or appointment.">
          <p className="text-sm leading-6 text-[var(--app-text-muted)]">
            {fybFamilies.length === 0
              ? "No active 500L families were found."
              : fybFamilies.map((family) => `${family.campus.key} ${family.identity.name}: ${family.headTerms[0]?.user.name ?? "vacant"}`).join(" · ")}
          </p>
          <form action={reconcileFybAction} className="mt-4">
            <input type="hidden" name="returnTo" value="/super-admin/system/maintenance" />
            <PendingButton label="Run reconciliation" pendingLabel="Reconciling…" variant="secondary" />
          </form>
        </Card>

        <Card title="Storage usage snapshot" description="Captures current Cloudinary usage into PostgreSQL for monitoring. It does not change stored files.">
          <p className="text-sm leading-6 text-[var(--app-text-muted)]">
            Cloudinary monthly credits are shared across storage, bandwidth and transformations. Snapshots help detect growth; they are not a guaranteed quota.
          </p>
          <form action={storageUsageAction} className="mt-4">
            <input type="hidden" name="returnTo" value="/super-admin/system/maintenance" />
            <PendingButton label="Record snapshot" pendingLabel="Recording…" variant="secondary" />
          </form>
        </Card>
      </div>

      <Card title="Recent failed email deliveries" description="Failures are recorded without message content or credentials.">
        {recentErrors.length === 0 ? <EmptyState message="No failed deliveries recorded." /> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {recentErrors.map((record) => (
              <li key={`${record.campusKey}:${record.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <span className="text-[var(--app-text-secondary)]">{record.campusKey} · {record.template}</span>
                <span className="text-xs text-[var(--app-text-muted)]">{record.error ?? "Unknown error"} · {record.createdAt.toLocaleDateString("en-NG")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Audit and security" description="Use the append-only audit log for a complete record of sensitive changes.">
        <div className="flex flex-wrap gap-2">
          <Link href="/super-admin/audit" className="btn-secondary">Open audit log</Link>
          <Link href="/super-admin/system/alerts" className="btn-secondary">Review alerts</Link>
          <Link href="/super-admin/system/access" className="btn-secondary">Review access</Link>
        </div>
      </Card>
    </div>
  );
}
