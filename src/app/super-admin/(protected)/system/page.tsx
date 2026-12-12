import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { findCampusRowsAcross } from "@/lib/db/cross-campus";
import { scopedCount, scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { Card, EmptyState, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { formatBytes, isStorageConfigured } from "@/lib/storage";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";
import { findPotentialDuplicateMembers } from "@/modules/members/member-identity.service";

export default async function SystemOverviewPage() {
  await requireSuperAdmin();
  const scope = await superAdminCampusScope();

  const [
    activeMembers,
    campuses,
    activeAssignments,
    pendingApplications,
    pendingDeletion,
    pendingServices,
    upcomingPrograms,
    publishedAnnouncements,
    usage,
    sentEmail,
    failedEmail,
    alerts,
    recentAudit,
    failedCleanup,
    anonymisedAccounts,
    duplicateIdentityGroups,
  ] = await Promise.all([
    scopedCount(scope, (db, campusId) => db.user.count({ where: { campusId, status: "ACTIVE" } })),
    findCampusRowsAcross((db) =>
      db.campus.findMany({
        include: { _count: { select: { members: true, units: true, campusFamilies: true } } },
        orderBy: { sortOrder: "asc" },
      }),
    ),
    scopedCount(scope, (db) => db.roleAssignment.count({ where: { effectiveUntil: null } })),
    Promise.all([
      scopedCount(scope, (db, campusId) => db.unitMembershipApplication.count({ where: { status: "PENDING", unit: { campusId } } })),
      scopedCount(scope, (db, campusId) => db.familyMembershipApplication.count({ where: { status: "PENDING", family: { campusId } } })),
    ]).then(([units, families]) => units + families),
    scopedCount(scope, (db) => db.accountDeletionRequest.count({ where: { status: "PENDING" } })),
    scopedCount(scope, (db) => db.serviceRequest.count({ where: { status: { in: ["SUBMITTED", "UNDER_REVIEW"] } } })),
    scopedCount(scope, (db, campusId) =>
      db.program.count({
        where: {
          status: { in: ["SCHEDULED", "ONGOING"] },
          startsAt: { gte: new Date() },
          OR: [{ campusId }, { unit: { campusId } }, { family: { campusId } }, { dcgGroup: { campusId } }],
        },
      }),
    ),
    scopedCount(scope, (db, campusId) => db.announcement.count({ where: { campusId, status: "PUBLISHED" } })),
    scopedFindMany(
      scope,
      (db) => db.storageUsageSnapshot.findMany({ orderBy: { capturedAt: "desc" }, take: 1 }),
      { sort: (a, b) => b.capturedAt.getTime() - a.capturedAt.getTime(), take: 1 },
    ).then((rows) => rows[0] ?? null),
    scopedCount(scope, (db) => db.emailDeliveryRecord.count({ where: { status: "SENT" } })),
    scopedCount(scope, (db) => db.emailDeliveryRecord.count({ where: { status: "FAILED" } })),
    scopedFindMany(
      scope,
      (db, _campusId, key) => db.adminAlert.findMany({ where: { acknowledgedAt: null }, orderBy: { createdAt: "desc" }, take: 5 }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))),
      { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 5 },
    ),
    scopedFindMany(
      scope,
      (db, _campusId, key) => db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 6, include: { actor: { select: { name: true } } } }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))),
      { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 6 },
    ),
    scopedCount(scope, (db) => db.assetDeletionJob.count({ where: { status: "FAILED" } })),
    scopedCount(scope, (db) => db.user.count({ where: { anonymizedAt: { not: null } } })),
    findPotentialDuplicateMembers(),
  ]);

  const scopedCampuses = scope.key ? campuses.filter((campus) => campus.key === scope.key) : campuses;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System administration"
        title="System overview"
        description="System-wide health, access, operations and governance. This workspace is separate from campus leadership and uses the environment-authenticated Super Administrator identity."
        actions={<Link href="/super-admin/system/settings" className="btn-secondary">System settings</Link>}
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active members" value={activeMembers} hint="Accounts with active membership" />
        <Stat label="Active assignments" value={activeAssignments} hint="Live administrative roles" />
        <Stat label="Pending applications" value={pendingApplications} hint="Forum and unit requests" />
        <Stat label="Pending deletions" value={pendingDeletion} hint="Awaiting review" />
        <Stat label="Cleanup failures" value={failedCleanup} hint="Cloudinary deletions requiring retry" />
        <Stat label="Anonymised accounts" value={anonymisedAccounts} hint="Retained only for historical references" />
        <Stat label="Duplicate identities" value={duplicateIdentityGroups.length} hint="Case-insensitive email matches" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Card title="Campus breakdown" description="Members, units and families across the fellowship.">
            <div className="grid gap-3 sm:grid-cols-2">
              {scopedCampuses.map((campus) => (
                <Link key={campus.id} href={`/super-admin/campuses/${campus.key.toLowerCase()}`} className="rounded-xl border border-[var(--app-border)] p-4 transition hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[var(--app-text)]">{campus.name}</p>
                      <p className="mt-1 text-xs text-[var(--app-text-muted)]">{campus._count.members} members · {campus._count.campusFamilies} forums · {campus._count.units} units</p>
                    </div>
                    <span className="text-[var(--app-text-subtle)]" aria-hidden>→</span>
                  </div>
                </Link>
              ))}
            </div>
          </Card>

          <div className="grid gap-4 sm:grid-cols-2">
            <Card title="Operations" description="Programs, announcements and service requests.">
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3"><dt className="text-[var(--app-text-muted)]">Upcoming programs</dt><dd className="font-semibold text-[var(--app-text)]">{upcomingPrograms}</dd></div>
                <div className="flex items-center justify-between gap-3"><dt className="text-[var(--app-text-muted)]">Published announcements</dt><dd className="font-semibold text-[var(--app-text)]">{publishedAnnouncements}</dd></div>
                <div className="flex items-center justify-between gap-3"><dt className="text-[var(--app-text-muted)]">Open service requests</dt><dd className="font-semibold text-[var(--app-text)]">{pendingServices}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/super-admin/programs" className="btn-secondary">Programs</Link>
                <Link href="/super-admin/announcements" className="btn-secondary">Announcements</Link>
                <Link href="/super-admin/services" className="btn-secondary">Services</Link>
              </div>
            </Card>

            <Card title="System health" description="Integration status and operational signals.">
              <dl className="space-y-3 text-sm">
                <div className="flex items-center justify-between gap-3"><dt className="text-[var(--app-text-muted)]">Cloudinary</dt><dd><StatusBadge status={isStorageConfigured() ? "ACTIVE" : "DRAFT"} /></dd></div>
                <div className="flex items-center justify-between gap-3"><dt className="text-[var(--app-text-muted)]">Gmail SMTP</dt><dd><StatusBadge status={isEmailConfigured() ? "ACTIVE" : "DRAFT"} /></dd></div>
                <div className="flex items-center justify-between gap-3"><dt className="text-[var(--app-text-muted)]">Storage used</dt><dd className="font-semibold text-[var(--app-text)]">{usage ? formatBytes(usage.storageBytes) : "No snapshot"}</dd></div>
                <div className="flex items-center justify-between gap-3"><dt className="text-[var(--app-text-muted)]">Email sent / failed</dt><dd className="font-semibold text-[var(--app-text)]">{sentEmail} / {failedEmail}</dd></div>
                <div className="flex items-center justify-between gap-3"><dt className="text-[var(--app-text-muted)]">Unresolved alerts</dt><dd className="font-semibold text-[var(--app-text)]">{alerts.length}</dd></div>
              </dl>
              <div className="mt-4 flex flex-wrap gap-2">
                <Link href="/super-admin/system/storage" className="btn-secondary">Storage</Link>
                <Link href="/super-admin/system/email" className="btn-secondary">Email</Link>
                <Link href="/super-admin/system/cleanup" className="btn-secondary">Cleanup</Link>
                <Link href="/super-admin/system/alerts" className="btn-secondary">Alerts</Link>
              </div>
            </Card>
          </div>

          <Card
            title="Member identity integrity"
            description="Duplicate detection uses normalized email evidence only. Similar names are never merged automatically."
          >
            {duplicateIdentityGroups.length === 0 ? (
              <EmptyState message="No duplicate member emails found. Campus changes keep the existing member id." />
            ) : (
              <div className="space-y-3">
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-800">
                  These records need manual review. The platform does not merge or delete ambiguous identities automatically.
                </p>
                <ul className="divide-y divide-[var(--app-border)]">
                  {duplicateIdentityGroups.map((group) => (
                    <li key={group.normalizedEmail} className="py-3 first:pt-0 last:pb-0">
                      <p className="font-mono text-[11px] font-semibold text-[var(--app-text)]">{group.normalizedEmail}</p>
                      <ul className="mt-1.5 space-y-1">
                        {group.members.map((member) => (
                          <li key={member.id} className="text-xs text-[var(--app-text-muted)]">
                            {member.name} · {member.campusKey ?? "No campus"} · {member.id}
                          </li>
                        ))}
                      </ul>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </Card>

          <Card title="Recent audit activity" description="Latest sensitive administrative changes." action={<Link href="/super-admin/audit" className="text-sm font-semibold text-[var(--app-link)] hover:underline">Open audit log</Link>}>
            {recentAudit.length === 0 ? <EmptyState message="No audit activity yet." /> : (
              <ul className="divide-y divide-[var(--app-border)]">
                {recentAudit.map((entry) => (
                  <li key={`${entry.campusKey}:${entry.id}`} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0 text-sm">
                    <div>
                      <p className="font-medium text-[var(--app-text-secondary)]">{entry.action}</p>
                      <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{entry.campusKey} · {entry.actor?.name ?? entry.actorLabel ?? "System"} · {entry.entityType}</p>
                    </div>
                    <time className="text-xs text-[var(--app-text-subtle)]">{entry.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</time>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card title="Administrative workspace">
            <div className="grid gap-2">
              {([
                ["Role assignments", "/super-admin/system/roles", "Grant and revoke scoped roles"],
                ["Access review", "/super-admin/system/access", "Review active assignments"],
                ["Storage", "/super-admin/system/storage", "Usage and recent files"],
                ["Email delivery", "/super-admin/system/email", "Provider and delivery records"],
                ["Cleanup & health", "/super-admin/system/cleanup", "Deletion jobs and reconciliation"],
                ["Reports & exports", "/super-admin/reports", "Scoped CSV, Excel and PDF reports"],
                ["Deleted accounts", "/super-admin/deleted-accounts", "Anonymised historical records"],
                ["Maintenance", "/super-admin/system/maintenance", "Snapshots and scheduled tasks"],
                ["Bulk cleanup", "/super-admin/system/data-cleanup", "Clear operational data by campus and date"],
              ] as const).map(([label, href, hint]) => (
                <Link key={href} href={href} className="rounded-xl border border-[var(--app-border)] px-3 py-2.5 transition hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                  <span className="block text-sm font-semibold text-[var(--app-text-secondary)]">{label}</span>
                  <span className="mt-0.5 block text-xs text-[var(--app-text-muted)]">{hint}</span>
                </Link>
              ))}
            </div>
          </Card>

          <Card title="Unresolved alerts" description="Security and anomaly signals." action={<Link href="/super-admin/system/alerts" className="text-xs font-semibold text-[var(--app-link)] hover:underline">View all</Link>}>
            {alerts.length === 0 ? <EmptyState message="No unresolved alerts." /> : (
              <ul className="space-y-3">
                {alerts.map((alert) => (
                  <li key={`${alert.campusKey}:${alert.id}`} className="text-sm">
                    <p className="font-mono text-[10px] font-bold uppercase tracking-wide text-[var(--app-accent-text)]">{alert.campusKey} · {alert.category}</p>
                    <p className="mt-0.5 text-[var(--app-text-secondary)]">{alert.message}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </aside>
      </div>
    </div>
  );
}
