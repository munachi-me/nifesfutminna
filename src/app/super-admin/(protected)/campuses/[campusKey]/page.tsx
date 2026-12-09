import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { KpiCard, KpiGrid } from "@/components/app/KpiCard";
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
  const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

  const [
    campus,
    activeMembers,
    graduates,
    units,
    families,
    dcgGroups,
    unitPending,
    familyPending,
    exitPending,
    upcomingPrograms,
    recentPrograms,
    announcements,
    leadership,
    closedSessions,
    pendingExits,
  ] = await Promise.all([
    db.campus.findUnique({ where: { key } }),
    db.user.count({ where: { status: "ACTIVE" } }),
    db.user.count({ where: { status: "GRADUATED" } }),
    db.unit.count({ where: { isActive: true } }),
    db.campusFamily.count({ where: { isActive: true } }),
    db.dcgGroup.count({ where: { isActive: true } }),
    db.unitMembershipApplication.count({ where: { status: "PENDING" } }),
    db.familyMembershipApplication.count({ where: { status: "PENDING" } }),
    db.membershipExitRequest.count({ where: { status: "PENDING" } }),
    db.program.findMany({
      where: { startsAt: { gte: now }, status: { in: ["SCHEDULED", "ONGOING"] } },
      include: { unit: { select: { name: true } }, family: { include: { identity: { select: { name: true } } } }, dcgGroup: { select: { name: true } } },
      orderBy: { startsAt: "asc" },
      take: 6,
    }),
    db.program.findMany({
      where: { startsAt: { lt: now } },
      include: { unit: { select: { name: true } }, family: { include: { identity: { select: { name: true } } } }, dcgGroup: { select: { name: true } } },
      orderBy: { startsAt: "desc" },
      take: 4,
    }),
    db.announcement.count({ where: { status: "PUBLISHED" } }),
    db.leadershipAssignment.findMany({
      where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }] },
      include: {
        position: { select: { title: true, key: true } },
        user: { select: { id: true, name: true, photoFileId: true } },
      },
      orderBy: { position: { sortOrder: "asc" } },
    }),
    db.attendanceSession.count({ where: { status: "CLOSED", windowEnd: { gte: thirtyDaysAgo } } }),
    db.membershipExitRequest.findMany({
      where: { status: "PENDING" },
      include: {
        user: { select: { name: true } },
        unit: { select: { name: true } },
        family: { include: { identity: { select: { name: true } } } },
        dcgGroup: { select: { name: true } },
      },
      orderBy: { createdAt: "asc" },
      take: 8,
    }),
  ]);

  if (!campus) notFound();

  const pendingRequests = unitPending + familyPending + exitPending;
  const quickLinks = [
    ["Members", `${base}/members`],
    ["Applications", `${base}/applications`],
    ["Leadership", `${base}/leadership`],
    ["Units", `${base}/units`],
    ["Forums", `${base}/families`],
    ["Programs", `${base}/programs`],
    ["Announcements", `${base}/announcements`],
    ["Attendance", `${base}/attendance`],
    ["Reports", `${base}/reports`],
    ["Campus settings", `${base}/settings`],
  ] as const;

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Super Administrator · Campus dashboard"
        title={`${campus.name} campus`}
        description="Campus-scoped oversight for members, organization, programs and requests. Ordinary campus administrators only see their authorized campus."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href={`${base}/members`} className="btn-secondary">Members</Link>
            <Link href={`${base}/applications`} className="btn-primary">Review requests</Link>
          </div>
        }
      />

      <KpiGrid>
        <KpiCard label="Active members" value={activeMembers} detail={`${graduates} graduate${graduates === 1 ? "" : "s"} retained`} href={`${base}/members`} icon="members" tone="brand" />
        <KpiCard label="Units" value={units} detail="Active campus units" href={`${base}/units`} icon="units" />
        <KpiCard label="Forums" value={families} detail="Cohort families" href={`${base}/families`} icon="families" />
        <KpiCard label="DCG cells" value={key === "GK" ? dcgGroups : 0} detail={key === "GK" ? "Active cells" : "DCG operates at GK only"} href={`${base}/dcg`} icon="dcg" />
      </KpiGrid>

      <KpiGrid>
        <KpiCard label="Pending requests" value={pendingRequests} detail={`${unitPending} unit · ${familyPending} forum · ${exitPending} exit`} href={`${base}/applications`} icon="attendance" tone={pendingRequests > 0 ? "warning" : "neutral"} />
        <KpiCard label="Upcoming programs" value={upcomingPrograms.length} detail="Scheduled or ongoing" href={`${base}/programs`} icon="programs" />
        <KpiCard label="Closed sessions" value={closedSessions} detail="Attendance sessions in the last 30 days" href={`${base}/attendance`} icon="check" tone="positive" />
        <KpiCard label="Announcements" value={announcements} detail="Published campus-wide" href={`${base}/announcements`} icon="announcements" />
      </KpiGrid>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Campus Main House Executive Council" description="Active leadership assignments in this campus.">
          {leadership.length === 0 ? (
            <EmptyState message="No active leadership assignments." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {leadership.map((assignment) => (
                <li key={assignment.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-[var(--app-text)]">{assignment.position.title}</p>
                    <Link href={`${base}/members/${assignment.user.id}`} className="text-xs text-[var(--app-link)] hover:underline">
                      {assignment.user.name}
                    </Link>
                  </div>
                  <StatusBadge status="ACTIVE" />
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={`Pending membership exits (${pendingExits.length})`} description="Members remain in their unit, forum or cell until the responsible head decides.">
          {pendingExits.length === 0 ? (
            <EmptyState message="No pending exit requests." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {pendingExits.map((request) => (
                <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--app-text)]">
                      {request.user.name} · {request.unit?.name ?? request.family?.identity.name ?? request.dcgGroup?.name ?? "Membership"}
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

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Upcoming programs" description="Campus, unit, forum and DCG programs.">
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
                    {formatDateTimeWAT(program.startsAt)} · {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Recent programs" description="Most recently held programs in this campus.">
          {recentPrograms.length === 0 ? (
            <EmptyState message="No past programs recorded." />
          ) : (
            <ul className="divide-y divide-[var(--app-border)]">
              {recentPrograms.map((program) => (
                <li key={program.id} className="flex items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <Link href={`${base}/programs/${program.id}`} className="truncate text-sm font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">
                      {program.title}
                    </Link>
                    <p className="text-[11px] text-[var(--app-text-muted)]">{formatDateTimeWAT(program.startsAt)}</p>
                  </div>
                  <StatusBadge status={program.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Campus workspace" description="Jump into the campus-scoped administrative tools.">
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
          {quickLinks.map(([label, href]) => (
            <Link key={href} href={href} className="rounded-lg border border-[var(--app-border)] px-3 py-2 text-xs font-semibold text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface-muted)]">
              {label}
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
