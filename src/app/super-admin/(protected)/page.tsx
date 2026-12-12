import Link from "next/link";
import { Card, PageHeader } from "@/components/ui";
import { KpiCard, KpiGrid } from "@/components/app/KpiCard";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { BirthdayTodayStrip, BirthdayWeekPanel } from "@/components/birthdays/BirthdayMemberCard";
import { getAdminBirthdayView } from "@/modules/birthdays/birthday.service";
import { findCampusRowsAcross } from "@/lib/db/cross-campus";
import { scopedCount, scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { RowActionLink, RowActionMenu } from "@/components/RowActionMenu";

function formatWhen(date: Date): string {
  return date.toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Lagos" });
}

export default async function SuperAdminOverview() {
  const superActor = await requireSuperAdmin();
  const scope = await superAdminCampusScope();
  const birthdays = await getAdminBirthdayView({ ...superActor, campusKey: scope.key });

  const [
    members,
    campuses,
    units,
    forums,
    unitPending,
    familyPending,
    exitPending,
    upcomingPrograms,
    pendingDeletions,
    alerts,
    failedEmail,
    failedCleanup,
    auditRows,
  ] = await Promise.all([
    scopedCount(scope, (db, campusId) => db.user.count({ where: { campusId, status: "ACTIVE" } })),
    findCampusRowsAcross((db) =>
      db.campus.findMany({
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { members: true, units: true, campusFamilies: true, dcgGroups: true } } },
      }),
    ),
    scopedCount(scope, (db, campusId) => db.unit.count({ where: { campusId, isActive: true } })),
    scopedCount(scope, (db, campusId) => db.campusFamily.count({ where: { campusId, isActive: true } })),
    scopedCount(scope, (db, campusId) => db.unitMembershipApplication.count({ where: { status: "PENDING", unit: { campusId } } })),
    scopedCount(scope, (db, campusId) => db.familyMembershipApplication.count({ where: { status: "PENDING", family: { campusId } } })),
    scopedCount(scope, (db, campusId) => db.membershipExitRequest.count({ where: { status: "PENDING", campusId } })),
    scopedCount(scope, (db, campusId) =>
      db.program.count({
        where: {
          startsAt: { gte: new Date() },
          status: { in: ["SCHEDULED", "ONGOING"] },
          OR: [{ campusId }, { unit: { campusId } }, { family: { campusId } }, { dcgGroup: { campusId } }],
        },
      }),
    ),
    scopedCount(scope, (db) => db.accountDeletionRequest.count({ where: { status: "PENDING" } })),
    scopedCount(scope, (db) => db.adminAlert.count({ where: { acknowledgedAt: null } })),
    scopedCount(scope, (db) => db.emailDeliveryRecord.count({ where: { status: "FAILED" } })),
    scopedCount(scope, (db) => db.assetDeletionJob.count({ where: { status: "FAILED" } })),
    scopedFindMany(scope, (db, _campusId, key) => db.auditLog.findMany({
      include: { actor: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 6,
    }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))), {
      sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
      take: 8,
    }),
  ]);

  const scopedCampuses = scope.key ? campuses.filter((campus) => campus.key === scope.key) : campuses;
  const pendingApplications = unitPending + familyPending + exitPending;
  const securitySignals = alerts + failedEmail + failedCleanup;

  const queue = [
    { label: "Membership applications", value: pendingApplications, href: "/super-admin/applications", detail: `${unitPending} unit · ${familyPending} forum · ${exitPending} exits` },
    { label: "Account deletions", value: pendingDeletions, href: "/super-admin/account-deletion-requests", detail: "Awaiting review" },
    { label: "Security signals", value: securitySignals, href: "/super-admin/system/alerts", detail: `${alerts} alerts · ${failedEmail} email · ${failedCleanup} cleanup` },
  ];

  const shortcuts = [
    ["Members", "/super-admin/members"],
    ["Applications", "/super-admin/applications"],
    ["Leadership", "/super-admin/leadership"],
    ["Units", "/super-admin/units"],
    ["Forums", "/super-admin/families"],
    ["Programs", "/super-admin/programs"],
    ["Announcements", "/super-admin/announcements"],
    ["Attendance", "/super-admin/attendance"],
    ["Birthdays", "/super-admin/birthdays"],
  ] as const;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Super Administrator"
        title="Control centre"
        description="Cross-campus oversight and system operations."
        actions={<Link href="/super-admin/system" className="btn-secondary">System overview</Link>}
      />

      <KpiGrid columns={5}>
        <KpiCard label="Active members" value={members} detail={scope.key ? `${scope.key} campus` : `${scopedCampuses.length} campuses`} href="/super-admin/members" icon="members" tone="brand" />
        <KpiCard label="Pending requests" value={pendingApplications} detail={`${exitPending} exit requests`} href="/super-admin/applications" icon="list" tone={pendingApplications > 0 ? "warning" : "neutral"} />
        <KpiCard label="Upcoming programs" value={upcomingPrograms} detail={`${units} active units · ${forums} forums`} href="/super-admin/programs" icon="programs" />
        <KpiCard label="Security signals" value={securitySignals} detail={`${pendingDeletions} deletion reviews`} href="/super-admin/system/alerts" icon="shield" tone={securitySignals > 0 ? "warning" : "positive"} />
        <KpiCard label="Birthdays today" value={birthdays.today.length} detail={scope.key ? `${scope.key} campus` : "All campuses"} href="/super-admin/birthdays" icon="birthday" tone="brand" />
      </KpiGrid>

      <BirthdayTodayStrip
        members={birthdays.today}
        hrefFor={(member) => `/super-admin/members/${member.id}`}
        showCampus={birthdays.campusKeys.length > 1}
      />
      <BirthdayWeekPanel
        members={birthdays.week.filter((member) => member.occurrenceLabel !== "Today")}
        hrefFor={(member) => `/super-admin/members/${member.id}`}
        viewAllHref="/super-admin/birthdays"
        showCampus={birthdays.campusKeys.length > 1}
      />

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card title="Campus comparison">
          <div className="app-table-wrap">
            <table className="app-table min-w-[560px]">
              <thead><tr><th>Campus</th><th>Members</th><th>Forums</th><th>Units</th><th>DCG</th><th className="app-action-col"><span className="sr-only">Actions</span></th></tr></thead>
              <tbody>
                {scopedCampuses.map((campus) => (
                  <tr key={campus.id}>
                    <td className="font-semibold text-[var(--app-text)]">{campus.name}</td>
                    <td>{campus._count.members}</td>
                    <td>{campus._count.campusFamilies}</td>
                    <td>{campus._count.units}</td>
                    <td>{campus.key === "GK" ? campus._count.dcgGroups : "—"}</td>
                    <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${campus.name}`}>
                        <RowActionLink href={`/super-admin/campuses/${campus.key.toLowerCase()}`} icon="eye">Open campus</RowActionLink>
                      </RowActionMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <Card title="Needs attention">
          <ul>
            {queue.map((item) => (
              <li key={item.label} className="app-list-row">
                <div className="min-w-0 flex-1">
                  <Link href={item.href} className="text-[13px] font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">{item.label}</Link>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)]">{item.detail}</p>
                </div>
                <span className={`text-sm font-semibold ${item.value > 0 ? "text-[var(--app-text)]" : "text-[var(--app-text-subtle)]"}`}>{item.value}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <div className="grid gap-3 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
        <Card title="Recent activity">
          {auditRows.length === 0 ? <p className="text-xs text-[var(--app-text-muted)]">No recorded activity yet.</p> : (
            <ul>
              {auditRows.map((entry) => (
                <li key={`${entry.campusKey}:${entry.id}`} className="app-list-row">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[12px] text-[var(--app-text-secondary)]">{entry.action.replaceAll(".", " ").replaceAll("_", " ")}</p>
                    <p className="mt-0.5 truncate text-[10px] text-[var(--app-text-subtle)]">{entry.campusKey} · {entry.actor?.name ?? "System"}</p>
                  </div>
                  <span className="shrink-0 text-[10px] text-[var(--app-text-subtle)]">{formatWhen(entry.createdAt)}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="System shortcuts">
          <div className="grid grid-cols-2 gap-1">
            {shortcuts.map(([label, href]) => (
              <Link key={href} href={href} className="app-menu-item">{label}</Link>
            ))}
          </div>
          <div className="mt-2 grid grid-cols-2 gap-1 border-t border-[var(--app-border)] pt-2">
            <Link href="/super-admin/system/roles" className="app-menu-item">Roles</Link>
            <Link href="/super-admin/system/access" className="app-menu-item">Access review</Link>
            <Link href="/super-admin/system/storage" className="app-menu-item">Storage</Link>
            <Link href="/super-admin/system/email" className="app-menu-item">Email</Link>
            <Link href="/super-admin/system/cleanup" className="app-menu-item">Cleanup</Link>
            <Link href="/super-admin/system/settings" className="app-menu-item">Settings</Link>
          </div>
        </Card>
      </div>
    </div>
  );
}
