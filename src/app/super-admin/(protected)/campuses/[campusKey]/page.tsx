import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { KpiCard, KpiGrid } from "@/components/app/KpiCard";
import { MemberAvatar } from "@/components/MemberAvatar";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { getCampusPrisma } from "@/lib/db/client";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { formatDateTimeWAT } from "@/lib/datetime";

export default async function CampusDashboardPage({ params }: { params: Promise<{ campusKey: string }> }) {
  await requireSuperAdmin();
  const { campusKey } = await params;
  const key = normalizeCampusKey(campusKey);
  if (!key) notFound();

  const db = getCampusPrisma(key);
  const base = `/super-admin/campuses/${key.toLowerCase()}`;
  const now = new Date();
  const campus = await db.campus.findUnique({ where: { key } });
  if (!campus) notFound();

  const [
    totalMembers,
    activeMembers,
    verifiedMembers,
    graduates,
    units,
    families,
    dcgGroups,
    dcgMembers,
    unitPending,
    familyPending,
    dcgPending,
    exitPending,
    upcomingProgramCount,
    upcomingPrograms,
    announcementCount,
    leadership,
    pendingExits,
    recentMembers,
    recentUnitDecisions,
    recentFamilyDecisions,
    recentLeadershipChanges,
    recentProgramsCreated,
  ] = await Promise.all([
    db.user.count({ where: { campusId: campus.id } }),
    db.user.count({ where: { campusId: campus.id, status: "ACTIVE" } }),
    db.user.count({ where: { campusId: campus.id, emailVerified: true, status: "ACTIVE" } }),
    db.user.count({ where: { campusId: campus.id, status: "GRADUATED" } }),
    db.unit.findMany({
      where: { campusId: campus.id, isActive: true },
      include: {
        memberships: { where: { role: "HEAD", status: "ACTIVE" }, select: { user: { select: { id: true, name: true, photoFileId: true } } } },
        _count: { select: { memberships: { where: { status: "ACTIVE" } } } },
      },
      orderBy: { name: "asc" },
    }),
    db.campusFamily.findMany({
      where: { campusId: campus.id, isActive: true },
      include: {
        identity: true,
        headTerms: { where: { endedAt: null }, select: { user: { select: { id: true, name: true, photoFileId: true } } } },
        _count: { select: { memberships: { where: { status: "ACTIVE" } } } },
      },
      orderBy: { academicLevel: "asc" },
    }),
    db.dcgGroup.findMany({
      where: { campusId: campus.id, isActive: true },
      include: { _count: { select: { memberships: { where: { status: "ACTIVE" } } } } },
      orderBy: { name: "asc" },
    }),
    db.dcgMembership.count({ where: { status: "ACTIVE", dcgGroup: { campusId: campus.id } } }),
    db.unitMembershipApplication.count({ where: { status: "PENDING", unit: { campusId: campus.id } } }),
    db.familyMembershipApplication.count({ where: { status: "PENDING", family: { campusId: campus.id } } }),
    db.dcgMembership.count({ where: { status: "PENDING", dcgGroup: { campusId: campus.id } } }),
    db.membershipExitRequest.count({ where: { status: "PENDING", campusId: campus.id } }),
    db.program.count({ where: { campusId: campus.id, startsAt: { gte: now }, status: { in: ["SCHEDULED", "ONGOING"] } } }),
    db.program.findMany({
      where: { campusId: campus.id, startsAt: { gte: now }, status: { in: ["SCHEDULED", "ONGOING"] } },
      include: { unit: { select: { name: true } }, family: { include: { identity: { select: { name: true } } } }, dcgGroup: { select: { name: true } } },
      orderBy: { startsAt: "asc" },
      take: 6,
    }),
    db.announcement.count({ where: { campusId: campus.id, status: "PUBLISHED" } }),
    db.leadershipAssignment.findMany({
      where: { position: { campusId: campus.id }, OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }] },
      include: {
        position: { select: { title: true, key: true, sortOrder: true } },
        user: { select: { id: true, name: true, photoFileId: true } },
      },
      orderBy: [{ position: { sortOrder: "asc" } }, { effectiveFrom: "asc" }],
    }),
    db.membershipExitRequest.findMany({
      where: { status: "PENDING", campusId: campus.id },
      include: {
        user: { select: { name: true } },
        unit: { select: { name: true } },
        family: { include: { identity: { select: { name: true } } } },
        dcgGroup: { select: { name: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 8,
    }),
    db.user.findMany({ where: { campusId: campus.id }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, name: true, createdAt: true } }),
    db.unitMembershipApplication.findMany({
      where: { status: { in: ["APPROVED", "REJECTED"] }, decidedAt: { not: null }, unit: { campusId: campus.id } },
      orderBy: { decidedAt: "desc" },
      take: 5,
      include: { user: { select: { id: true, name: true } }, unit: { select: { name: true } } },
    }),
    db.familyMembershipApplication.findMany({
      where: { status: { in: ["APPROVED", "REJECTED"] }, decidedAt: { not: null }, family: { campusId: campus.id } },
      orderBy: { decidedAt: "desc" },
      take: 5,
      include: { user: { select: { id: true, name: true } }, family: { include: { identity: { select: { name: true } } } } },
    }),
    db.leadershipAssignment.findMany({
      where: { position: { campusId: campus.id } },
      orderBy: { effectiveFrom: "desc" },
      take: 5,
      include: { user: { select: { id: true, name: true } }, position: { select: { title: true } } },
    }),
    db.program.findMany({ where: { campusId: campus.id }, orderBy: { createdAt: "desc" }, take: 5, select: { id: true, title: true, createdAt: true } }),
  ]);

  const pendingRequests = unitPending + familyPending + dcgPending + exitPending;
  const unitHeads = new Set(units.flatMap((unit) => unit.memberships.map((membership) => membership.user.id))).size;
  const mainHouseRows = [
    ...leadership.map((assignment) => ({
      id: assignment.id,
      user: assignment.user,
      title: assignment.position.title,
    })),
    ...units.flatMap((unit) =>
      unit.memberships.map((membership) => ({
        id: `unit-head-${unit.id}-${membership.user.id}`,
        user: membership.user,
        title: `${unit.headDesignation} · ${unit.name} Unit Head`,
      })),
    ),
  ];
  const quickLinks: Array<{ label: string; href: string }> = [
    { label: "Members", href: `${base}/members` },
    { label: "Applications", href: `${base}/applications` },
    { label: "Leadership", href: `${base}/leadership` },
    { label: "Forums", href: `${base}/families` },
    { label: "Units", href: `${base}/units` },
    ...(key === "GK" ? [{ label: "DCG", href: `${base}/dcg` }] : []),
    { label: "Programs", href: `${base}/programs` },
    { label: "Announcements", href: `${base}/announcements` },
    { label: "Attendance", href: `${base}/attendance` },
    { label: "Service requests", href: `${base}/services` },
    { label: "Prayer requests", href: `${base}/prayer-requests` },
    { label: "Reports", href: `${base}/reports` },
    { label: "Campus settings", href: `${base}/settings` },
  ];

  const activity = [
    ...recentMembers.map((member) => ({
      id: `member-${member.id}`,
      title: `${member.name} registered`,
      detail: "New member account",
      at: member.createdAt,
      href: `${base}/members/${member.id}`,
    })),
    ...recentUnitDecisions.map((application) => ({
      id: `unit-${application.id}`,
      title: `Unit application ${application.status.toLowerCase()}`,
      detail: `${application.user.name} · ${application.unit.name}`,
      at: application.decidedAt ?? application.createdAt,
      href: `${base}/applications`,
    })),
    ...recentFamilyDecisions.map((application) => ({
      id: `forum-${application.id}`,
      title: `Forum application ${application.status.toLowerCase()}`,
      detail: `${application.user.name} · ${application.family.identity.name}`,
      at: application.decidedAt ?? application.createdAt,
      href: `${base}/applications`,
    })),
    ...recentLeadershipChanges.map((assignment) => ({
      id: `leadership-${assignment.id}`,
      title: `${assignment.position.title} updated`,
      detail: assignment.user.name,
      at: assignment.effectiveFrom,
      href: `${base}/leadership`,
    })),
    ...recentProgramsCreated.map((program) => ({
      id: `program-${program.id}`,
      title: "Program created",
      detail: program.title,
      at: program.createdAt,
      href: `${base}/programs/${program.id}`,
    })),
  ].sort((a, b) => b.at.getTime() - a.at.getTime()).slice(0, 8);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={`Super Administrator · ${campus.key} campus`}
        title={`${campus.name} campus`}
        description={`Campus-scoped oversight for ${campus.name}. This dashboard reads only ${campus.key} records and links to the campus management workspace.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`${base}/members`} className="btn-secondary">Campus members</Link>
            <Link href={`${base}/applications`} className="btn-primary">Review requests</Link>
          </div>
        }
      />

      <KpiGrid>
        <KpiCard label="Total members" value={totalMembers} detail={`${activeMembers} active · ${graduates} graduated`} href={`${base}/members`} icon="members" tone="brand" />
        <KpiCard label="Verified members" value={verifiedMembers} detail="Active accounts with verified email" href={`${base}/members`} icon="check" />
        <KpiCard label="Main House executives" value={mainHouseRows.length} detail={`${leadership.length} campus position${leadership.length === 1 ? "" : "s"} · ${unitHeads} unit head${unitHeads === 1 ? "" : "s"}`} href={`${base}/leadership`} icon="leadership" />
        <KpiCard label="Pending requests" value={pendingRequests} detail={`${familyPending} forum · ${unitPending} unit · ${dcgPending} DCG · ${exitPending} exit`} href={`${base}/applications`} icon="attendance" tone={pendingRequests > 0 ? "warning" : "neutral"} />
      </KpiGrid>

      <KpiGrid>
        <KpiCard label="Campus forums" value={families.length} detail="Active cohort forums" href={`${base}/families`} icon="families" />
        <KpiCard label="Units" value={units.length} detail="Active serving units" href={`${base}/units`} icon="units" />
        <KpiCard label="DCG cells" value={dcgGroups.length} detail={`${dcgMembers} active DCG membership${dcgMembers === 1 ? "" : "s"}`} href={`${base}/dcg`} icon="dcg" />
        <KpiCard label="Upcoming programs" value={upcomingProgramCount} detail={`${announcementCount} published announcements`} href={`${base}/programs`} icon="programs" />
      </KpiGrid>

      <div className="grid items-start gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <Card title="Main House Executive Council" description="Current active assignments. Vacant positions are managed from the leadership page.">
          {mainHouseRows.length === 0 ? (
            <EmptyState message="No active leadership assignments." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {mainHouseRows.map((row) => (
                <li key={row.id} className="flex items-center gap-3 py-2.5 first:pt-0 last:pb-0">
                  <MemberAvatar
                    name={row.user.name}
                    src={row.user.photoFileId ? `/api/members/${row.user.id}/photo` : null}
                    size="xs"
                  />
                  <div className="min-w-0 flex-1">
                    <Link href={`${base}/members/${row.user.id}`} className="block truncate text-sm font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                      {row.user.name}
                    </Link>
                    <p className="truncate text-[11px] text-[var(--app-text-muted)]">{row.title}</p>
                  </div>
                  <StatusBadge status="ACTIVE" />
                </li>
              ))}
            </ul>
          )}
          <Link href={`${base}/leadership`} className="mt-3 inline-flex text-xs font-semibold text-[var(--app-link)] hover:underline">
            Manage campus leadership →
          </Link>
        </Card>

        <Card title="Recent activity" description="Registrations, decisions, leadership changes and programs.">
          {activity.length === 0 ? (
            <EmptyState message="No recent activity recorded." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {activity.map((item) => (
                <li key={item.id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link href={item.href} className="block truncate text-sm font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                    {item.title}
                  </Link>
                  <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)]">{item.detail} · {formatDateTimeWAT(item.at)}</p>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Forums" description="Cohort forums, academic levels, members and heads.">
          {families.length === 0 ? (
            <EmptyState message="No active forums." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {families.map((family) => (
                <li key={family.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link href={`${base}/families/${family.id}`} className="text-sm font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                      {family.identity.name} <span className="font-normal text-[var(--app-text-muted)]">({family.academicLevel}L)</span>
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)]">
                      Head: {family.headTerms[0]?.user.name ?? "Vacant"}
                      {family.academicLevel === "500" && family.headTerms[0] ? " · FYB Cord" : ""}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[var(--app-border)] px-2 py-1 text-[10px] font-semibold text-[var(--app-text-muted)]">
                    {family._count.memberships} members
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Units" description="Serving units, heads and active members.">
          {units.length === 0 ? (
            <EmptyState message="No active units." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {units.map((unit) => (
                <li key={unit.id} className="flex items-start justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link href={`${base}/units/${unit.id}`} className="text-sm font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                      {unit.name}
                    </Link>
                    <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)]">
                      {unit.headDesignation} · Head: {unit.memberships[0]?.user.name ?? "Vacant"}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-full border border-[var(--app-border)] px-2 py-1 text-[10px] font-semibold text-[var(--app-text-muted)]">
                    {unit._count.memberships} members
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {key === "GK" ? (
        <Card title="Discipleship Cell Groups" description="DCG cells and active memberships at GK campus.">
          {dcgGroups.length === 0 ? (
            <EmptyState message="No active DCG cells." />
          ) : (
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {dcgGroups.map((group) => (
                <Link key={group.id} href={`${base}/dcg`} className="rounded-lg border border-[var(--app-border)] px-3 py-2 text-xs transition hover:bg-[var(--app-surface-muted)]">
                  <span className="block truncate font-semibold text-[var(--app-text)]">{group.name}</span>
                  <span className="mt-0.5 block text-[var(--app-text-muted)]">{group._count.memberships} active member{group._count.memberships === 1 ? "" : "s"}</span>
                </Link>
              ))}
            </div>
          )}
        </Card>
      ) : null}

      <div className="grid items-start gap-5 xl:grid-cols-2">
        <Card title="Upcoming programs" description="Campus, forum, unit and DCG programs.">
          {upcomingPrograms.length === 0 ? (
            <EmptyState message="No upcoming programs." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {upcomingPrograms.map((program) => (
                <li key={program.id} className="py-2.5 first:pt-0 last:pb-0">
                  <Link href={`${base}/programs/${program.id}`} className="text-sm font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                    {program.title}
                  </Link>
                  <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">
                    {formatDateTimeWAT(program.startsAt)} · {program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? "Campus"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Pending membership exits" description="Members remain in their forum, unit or cell until the responsible head decides.">
          {pendingExits.length === 0 ? (
            <EmptyState message="No pending exit requests." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {pendingExits.map((request) => (
                <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--app-text)]">
                      {request.user.name} · {request.family?.identity.name ?? request.unit?.name ?? request.dcgGroup?.name ?? "Membership"}
                    </p>
                    <p className="text-[11px] capitalize text-[var(--app-text-muted)]">
                      {request.membershipType.toLowerCase()} · submitted {formatDateTimeWAT(request.createdAt)}
                    </p>
                  </div>
                  <Link href={`${base}/applications?type=exit`} className="text-xs font-semibold text-[var(--app-link)] hover:underline">Review</Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Campus workspace" description="Jump into the campus-scoped administrative tools.">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {quickLinks.map((item) => (
            <Link key={item.href} href={item.href} className="rounded-lg border border-[var(--app-border)] px-3 py-2 text-xs font-semibold text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface-muted)]">
              {item.label}
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
