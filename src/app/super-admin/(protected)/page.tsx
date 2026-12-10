import Link from "next/link";
import { Card, PageHeader, Stat } from "@/components/ui";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { countDistinctAcross, findCampusRowsAcross } from "@/lib/db/cross-campus";
import { sumOwnerCounts } from "@/lib/db/campus-owner";

export default async function SuperAdminOverview() {
  await requireSuperAdmin();

  const [
    members,
    campuses,
    units,
    forums,
    dcgGroups,
    unitPending,
    familyPending,
    exitPending,
    upcomingPrograms,
    pendingDeletions,
    alerts,
    failedEmail,
    failedCleanup,
  ] = await Promise.all([
    sumOwnerCounts(({ db, campusId }) => db.user.count({ where: { campusId, status: "ACTIVE" } })),
    findCampusRowsAcross((db) =>
      db.campus.findMany({
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { members: true, units: true, campusFamilies: true, dcgGroups: true } } },
      }),
    ),
    sumOwnerCounts(({ db, campusId }) => db.unit.count({ where: { campusId, isActive: true } })),
    sumOwnerCounts(({ db, campusId }) => db.campusFamily.count({ where: { campusId, isActive: true } })),
    sumOwnerCounts(({ db, campusId }) => db.dcgGroup.count({ where: { campusId, isActive: true } })),
    sumOwnerCounts(({ db, campusId }) => db.unitMembershipApplication.count({ where: { status: "PENDING", unit: { campusId } } })),
    sumOwnerCounts(({ db, campusId }) => db.familyMembershipApplication.count({ where: { status: "PENDING", family: { campusId } } })),
    sumOwnerCounts(({ db, campusId }) => db.membershipExitRequest.count({ where: { status: "PENDING", campusId } })),
    sumOwnerCounts(({ db, campusId }) =>
      db.program.count({
        where: {
          startsAt: { gte: new Date() },
          status: { in: ["SCHEDULED", "ONGOING"] },
          OR: [{ campusId }, { unit: { campusId } }, { family: { campusId } }, { dcgGroup: { campusId } }],
        },
      }),
    ),
    countDistinctAcross((db) => db.accountDeletionRequest.findMany({ where: { status: "PENDING" }, select: { id: true } })),
    countDistinctAcross((db) => db.adminAlert.findMany({ where: { acknowledgedAt: null }, select: { id: true } })),
    countDistinctAcross((db) => db.emailDeliveryRecord.findMany({ where: { status: "FAILED" }, select: { id: true } })),
    countDistinctAcross((db) => db.assetDeletionJob.findMany({ where: { status: "FAILED" }, select: { id: true } })),
  ]);
  const pendingApplications = unitPending + familyPending + exitPending;

  const tools = [
    ["Global member directory", "/super-admin/members", "Search, filter and sort every member"],
    ["GK campus dashboard", "/super-admin/campuses/gk", "Campus operations at a glance"],
    ["Bosso campus dashboard", "/super-admin/campuses/bosso", "Campus operations at a glance"],
    ["System overview", "/super-admin/system", "Health and operations"],
    ["Role assignments", "/super-admin/system/roles", "Grant and revoke roles"],
    ["Access review", "/super-admin/system/access", "Inspect active access"],
    ["Storage", "/super-admin/system/storage", "Files and usage"],
    ["Email delivery", "/super-admin/system/email", "SMTP and delivery records"],
    ["Cleanup & health", "/super-admin/system/cleanup", "Failed jobs and reconciliation"],
    ["Bulk cleanup", "/super-admin/system/data-cleanup", "Destructive data cleanup"],
    ["System settings", "/super-admin/system/settings", "Configuration status"],
  ] as const;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Super Administrator"
        title="Control centre"
        description="System-wide oversight for the NIFES FUTMinna ecosystem. This workspace is authenticated by the deployment environment and is separate from member administration."
        actions={
          <Link href="/super-admin/system" className="btn-primary">
            Open system overview
          </Link>
        }
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active members" value={members} hint="Across both campuses" />
        <Stat label="Campus forums" value={forums} hint="Cohort families across both campuses" />
        <Stat label="Pending requests" value={pendingApplications} hint={`${exitPending} membership exit${exitPending === 1 ? "" : "s"}`} />
        <Stat label="Upcoming programs" value={upcomingPrograms} hint="Scheduled or ongoing" />
      </div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active units" value={units} hint={`${forums} campus forums · ${dcgGroups} DCG cells`} />
        <Stat label="DCG cells" value={dcgGroups} hint="Active cells (GK only)" />
        <Stat label="Pending deletions" value={pendingDeletions} hint="Awaiting Super Administrator review" />
        <Stat label="Security signals" value={alerts + failedEmail + failedCleanup} hint="Alerts and failed operations" />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title="Campuses" description="Members, forums and units in each campus.">
          <ul className="divide-y divide-[var(--app-border)]">
            {campuses.map((campus) => (
              <li key={campus.id} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                <div>
                  <p className="text-sm font-semibold text-[var(--app-text)]">{campus.name}</p>
                  <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                    {campus._count.members} members · {campus._count.campusFamilies} forums · {campus._count.units} units
                    {campus.key === "GK" ? ` · ${campus._count.dcgGroups} DCG cells` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <Link href={`/super-admin/campuses/${campus.key.toLowerCase()}`} className="text-sm font-semibold text-[var(--app-link)] hover:underline">
                    Dashboard
                  </Link>
                  <Link href={`/super-admin/campuses/${campus.key.toLowerCase()}`} className="text-sm font-semibold text-[var(--app-text-muted)] hover:underline">
                    Manage
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="System tools" description="Privileged operations that are unavailable to ordinary administrators.">
          <div className="grid gap-2 sm:grid-cols-2">
            {tools.map(([label, href, hint]) => (
              <Link key={href} href={href} className="rounded-xl border border-[var(--app-border)] px-3 py-2.5 transition hover:bg-[var(--app-surface-muted)]">
                <span className="block text-sm font-semibold text-[var(--app-text-secondary)]">{label}</span>
                <span className="mt-0.5 block text-[11px] text-[var(--app-text-muted)]">{hint}</span>
              </Link>
            ))}
          </div>
          {pendingDeletions > 0 ? (
            <p className="mt-4 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-800">
              {pendingDeletions} account deletion request{pendingDeletions === 1 ? "" : "s"} awaiting review.
            </p>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
