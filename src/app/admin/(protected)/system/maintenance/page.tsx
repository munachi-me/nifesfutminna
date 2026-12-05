import Link from "next/link";
import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, PageHeader, Stat } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { reconcileFybAction, storageUsageAction } from "@/app/admin/actions";

export default async function MaintenancePage() {
  const actor = await getAdminActor();
  if (!actor) return null;

  const [orphanedFamilyPhotos, familyCohorts, fybFamilies, storageSnapshots, recentErrors] = await Promise.all([
    prisma.user.count({ where: { photoFileId: null, image: { not: null } } }),
    prisma.familyIdentity.count(),
    prisma.campusFamily.findMany({
      where: { isActive: true, identity: { level: "500" } },
      include: {
        identity: true,
        campus: { select: { key: true } },
        headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
      },
    }),
    prisma.storageUsageSnapshot.count(),
    prisma.emailDeliveryRecord.findMany({ where: { status: "FAILED" }, orderBy: { createdAt: "desc" }, take: 5 }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · operations"
        title="Maintenance and reconciliation"
        description="Safe, explicit maintenance tools. Each action is permission-checked on the server and recorded in the audit log."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Family cohorts" value={familyCohorts} hint="Each has a GK and Bosso group" />
        <Stat label="500L family groups" value={fybFamilies.length} hint="GK and Bosso; the Family Head carries FYB Cord" />
        <Stat label="Storage snapshots" value={storageSnapshots} />
        <Stat label="Photo fallback records" value={orphanedFamilyPhotos} hint="Legacy image field without file metadata" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="FYB Cord reconciliation" description="Ensures the 500L Family Head carries the FYB Cord dual designation without creating a second person or appointment.">
          <p className="text-sm leading-6 text-[var(--app-text-muted)]">
            {fybFamilies.length === 0
              ? "No active 500L families were found."
              : fybFamilies.map((family) => `${family.campus.key} ${family.identity.name}: ${family.headTerms[0]?.user.name ?? "vacant"}`).join(" · ")}
          </p>
          <form action={reconcileFybAction} className="mt-4">
            <PendingButton label="Run reconciliation" pendingLabel="Reconciling…" variant="secondary" />
          </form>
        </Card>

        <Card title="Storage usage snapshot" description="Captures current Cloudinary usage into PostgreSQL for monitoring. It does not change stored files.">
          <p className="text-sm leading-6 text-[var(--app-text-muted)]">
            Cloudinary monthly credits are shared across storage, bandwidth and transformations. Snapshots help detect growth; they are not a guaranteed quota.
          </p>
          <form action={storageUsageAction} className="mt-4">
            <PendingButton label="Record snapshot" pendingLabel="Recording…" variant="secondary" />
          </form>
        </Card>
      </div>

      <Card title="Recent failed email deliveries" description="Failures are recorded without message content or credentials.">
        {recentErrors.length === 0 ? <EmptyState message="No failed deliveries recorded." /> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {recentErrors.map((record) => (
              <li key={record.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <span className="text-[var(--app-text-secondary)]">{record.template}</span>
                <span className="text-xs text-[var(--app-text-muted)]">{record.error ?? "Unknown error"} · {record.createdAt.toLocaleDateString("en-NG")}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title="Audit and security" description="Use the append-only audit log for a complete record of sensitive changes.">
        <div className="flex flex-wrap gap-2">
          <Link href="/admin/audit" className="btn-secondary">Open audit log</Link>
          <Link href="/admin/system/alerts" className="btn-secondary">Review alerts</Link>
          <Link href="/admin/system/access" className="btn-secondary">Review access</Link>
        </div>
      </Card>
    </div>
  );
}
