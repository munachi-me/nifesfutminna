import Link from "next/link";
import { redirect } from "next/navigation";
import { Notice, PageHeader, StatusBadge } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { getUnreadNotificationCount } from "@/modules/notifications/services/notification-inbox.service";
import { prisma } from "@/lib/db/client";
import { hasAdminAccess } from "@/lib/rbac/authorize";
import { displayUserTag } from "@/lib/rbac/tag-display";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";
import { getAttendanceKpi } from "@/modules/attendance/attendance-kpi.service";
import { KpiCard, KpiGrid } from "@/components/app/KpiCard";
import { MemberAvatar } from "@/components/MemberAvatar";
import { AnnouncementRow } from "@/components/announcements/AnnouncementRow";
import { BirthdayGreeting } from "@/components/birthdays/BirthdayGreeting";
import { BirthdayTodayStrip, BirthdayWeekPanel } from "@/components/birthdays/BirthdayMemberCard";
import { getMemberBirthdayView } from "@/modules/birthdays/birthday.service";
import { todayInLagos } from "@/modules/birthdays/birthday.rules";
import { listExitRequestsForMember } from "@/modules/membership-exit/exit.service";

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" });
}

function formatDateTime(date: Date): string {
  return date.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

function dayParts(date: Date): { day: string; month: string } {
  return {
    day: date.toLocaleDateString("en-NG", { day: "2-digit", timeZone: "Africa/Lagos" }),
    month: date.toLocaleDateString("en-NG", { month: "short", timeZone: "Africa/Lagos" }).toUpperCase(),
  };
}

function greetingForNow(): string {
  const hour = Number(new Intl.DateTimeFormat("en-NG", { hour: "numeric", hour12: false, timeZone: "Africa/Lagos" }).format(new Date()));
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ notice?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");
  const { notice } = await searchParams;

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      campus: true,
      unitMemberships: { where: { status: "ACTIVE" }, include: { unit: true }, orderBy: { joinedAt: "asc" } },
      familyMemberships: {
        where: { status: "ACTIVE" },
        include: { family: { include: { identity: true, campus: true } } },
      },
      dcgMemberships: { include: { dcgGroup: true } },
      tags: { include: { tag: true, campus: { select: { key: true } }, unit: true, family: { include: { identity: true } } } },
      familyApplications: { where: { status: "PENDING" }, include: { family: { include: { identity: true } } } },
      unitApplications: { where: { status: "PENDING" }, include: { unit: true } },
    },
  });
  if (!user) redirect("/login");

  const unitIds = user.unitMemberships.map((membership) => membership.unitId);
  const familyIds = user.familyMemberships.map((membership) => membership.familyId);
  const activeDcgMemberships = user.dcgMemberships.filter((membership) => membership.status === "ACTIVE");
  const dcgIds = activeDcgMemberships.map((membership) => membership.dcgGroupId);

  const [programs, announcements, unreadCount, attendance, exitRequests, birthdays] = await Promise.all([
    prisma.program.findMany({
      where: {
        status: { in: ["SCHEDULED", "ONGOING"] },
        startsAt: { gte: new Date() },
        OR: [
          { scope: "BOTH_CAMPUSES" },
          { scope: "CAMPUS" },
          { scope: "UNIT", unitId: { in: unitIds.length ? unitIds : ["none"] } },
          { scope: "FAMILY", familyId: { in: familyIds.length ? familyIds : ["none"] } },
          { scope: "DCG", dcgGroupId: { in: dcgIds.length ? dcgIds : ["none"] } },
        ],
      },
      include: {
        campus: true,
        sessions: { include: { campus: true }, orderBy: { startsAt: "asc" } },
        unit: true,
        family: { include: { identity: true } },
        dcgGroup: true,
      },
      orderBy: { startsAt: "asc" },
      take: 5,
    }),
    listAnnouncementsForMember(actor.id),
    getUnreadNotificationCount(actor, "MEMBER"),
    getAttendanceKpi(actor.id),
    listExitRequestsForMember(actor),
    getMemberBirthdayView(actor),
  ]);

  const pendingExits = exitRequests.filter((request) => request.status === "PENDING");
  const pendingApplications = [
    ...user.unitApplications.map((application) => ({ id: application.id, name: application.unit.name, type: "Unit", createdAt: application.createdAt })),
    ...user.familyApplications.map((application) => ({ id: application.id, name: `${application.family.identity.name} forum`, type: "Forum", createdAt: application.createdAt })),
  ];
  const profileFields = [user.name, user.phone, user.gender, user.department, user.academicLevel, user.location];
  const profileComplete = Math.round((profileFields.filter(Boolean).length / profileFields.length) * 100);
  const showAdmin = hasAdminAccess(actor);
  const family = user.familyMemberships[0]?.family;
  const dcg = activeDcgMemberships[0]?.dcgGroup;
  const locationSummary = [user.campus?.name, user.department, user.academicLevel ? `${user.academicLevel}L` : null].filter(Boolean).join(" · ");
  const attendanceLabel = attendance.percentage === null ? "N/A" : `${attendance.percentage}%`;
  const birthdayCount = birthdays.today.length + (birthdays.ownIsToday && !birthdays.today.some((member) => member.id === actor.id) ? 1 : 0);
  const upcomingBirthdays = birthdays.week.filter((member) => member.occurrenceLabel !== "Today");
  const birthdayHref = (member: { id: string }) => (member.id === actor.id ? "/profile" : `/member/${member.id}`);
  const birthdayYear = todayInLagos().year;

  return (
    <div className="space-y-5">
      {notice === "admin_required" ? <Notice tone="error">That area is reserved for authorized administrators.</Notice> : null}
      {birthdays.ownIsToday ? <BirthdayGreeting name={user.name.split(" ")[0]!} year={birthdayYear} /> : null}

      <PageHeader
        eyebrow="Member portal"
        title={`${greetingForNow()}, ${user.name.split(" ")[0]}.`}
        description={locationSummary || "Your fellowship at a glance."}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link href="/attendance/check-in" className="btn-secondary">Check in</Link>
            <Link href="/dashboard/programs" className="btn-primary">Browse programs</Link>
            {showAdmin ? <Link href="/admin" className="btn-secondary">Admin workspace</Link> : null}
          </div>
        }
      />

      <KpiGrid>
        <KpiCard label="Forum" value={family?.identity.name ?? "Not set"} detail={family ? `${family.academicLevel}L family` : "Apply to your forum"} href="/families" icon="families" tone="brand" />
        <KpiCard label="Units" value={user.unitMemberships.length} detail={user.unitMemberships.map((membership) => membership.unit.name).join(", ") || "No unit yet"} href="/units" icon="units" />
        <KpiCard label="DCG" value={activeDcgMemberships.length} detail={dcg?.name ?? (user.campus?.key === "GK" ? "Not joined yet" : "GK campus only")} href="/dcg" icon="dcg" />
        <KpiCard label="Attendance rate" value={attendanceLabel} detail="Overall attendance" href="/attendance" icon="attendance" tone="neutral" />
        <KpiCard label="Birthdays today" value={birthdayCount} detail={birthdayCount ? "Celebrating today" : "No birthdays today"} href="/birthdays" icon="birthday" tone="brand" />
      </KpiGrid>

      <BirthdayTodayStrip members={birthdays.today} hrefFor={birthdayHref} />

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-5">
          <section className="app-panel" aria-labelledby="upcoming-heading">
            <div className="app-panel-header">
              <div>
                <h2 id="upcoming-heading" className="app-panel-title">Upcoming programs</h2>
                <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">The next gatherings across your campus, unit, forum and DCG.</p>
              </div>
              <Link href="/dashboard/programs" className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">View all</Link>
            </div>
            {programs.length === 0 ? (
              <div className="app-empty">No upcoming programs in your feed.</div>
            ) : (
              <ul>
                {programs.map((program) => {
                  const firstSession = program.sessions[0];
                  const start = firstSession?.startsAt ?? program.startsAt;
                  const venue = firstSession?.venue ?? program.venue;
                  const campus = program.scope === "BOTH_CAMPUSES"
                    ? "Both campuses"
                    : firstSession?.campus?.key ?? program.campus?.key ?? "Campus";
                  const date = dayParts(start);
                  return (
                    <li key={program.id} className="app-list-row">
                      <div className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] text-center leading-none">
                        <span className="block text-[13px] font-bold text-[var(--app-text)]">{date.day}</span>
                        <span className="mt-0.5 block text-[8px] font-bold tracking-wide text-[var(--app-text-muted)]">{date.month}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[13px] font-semibold text-[var(--app-text)]">{program.title}</p>
                        <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)]">
                          {formatDateTime(start)} WAT{venue ? ` · ${venue}` : ""} · {campus}
                        </p>
                      </div>
                      <span className="hidden shrink-0 text-[10px] font-medium text-[var(--app-text-subtle)] sm:block">
                        {program.family?.identity.name ?? program.unit?.name ?? program.dcgGroup?.name ?? (program.scope === "BOTH_CAMPUSES" ? "Both campuses" : "Campus")}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="app-panel" aria-labelledby="announcements-heading">
            <div className="app-panel-header">
              <div>
                <h2 id="announcements-heading" className="app-panel-title">Recent announcements</h2>
                <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Updates from leadership, your unit, forum and DCG.</p>
              </div>
              <Link href="/dashboard/announcements" className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">View all</Link>
            </div>
            {announcements.length === 0 ? (
              <div className="app-empty">No announcements for you yet.</div>
            ) : (
              <div>
                {announcements.slice(0, 4).map((announcement) => (
                  <AnnouncementRow key={announcement.id} announcement={announcement} href={`/dashboard/announcements/${announcement.id}`} />
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="app-panel" aria-labelledby="actions-heading">
            <div className="app-panel-header">
              <h2 id="actions-heading" className="app-panel-title">Needs your attention</h2>
            </div>
            <div className="app-panel-body space-y-3">
              {pendingApplications.length === 0 && pendingExits.length === 0 ? (
                <p className="text-xs text-[var(--app-text-muted)]">Nothing needs your attention.</p>
              ) : (
                <ul className="space-y-2">
                  {pendingApplications.map((application) => (
                    <li key={`${application.type}-${application.id}`} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--app-text)]">{application.name}</p>
                        <p className="text-[10px] text-[var(--app-text-subtle)]">{application.type} · {formatDate(application.createdAt)}</p>
                      </div>
                      <StatusBadge status="PENDING" />
                    </li>
                  ))}
                  {pendingExits.map((request) => (
                    <li key={request.id} className="flex items-center justify-between gap-2 text-xs">
                      <div className="min-w-0">
                        <p className="truncate font-medium text-[var(--app-text)]">Exit: {request.unit?.name ?? request.family?.identity.name ?? request.dcgGroup?.name ?? "membership"}</p>
                        <p className="text-[10px] text-[var(--app-text-subtle)] capitalize">{request.membershipType.toLowerCase()} · {formatDate(request.createdAt)}</p>
                      </div>
                      <StatusBadge status="PENDING" />
                    </li>
                  ))}
                </ul>
              )}
              <Link href="/dashboard/memberships" className="inline-block text-[11px] font-semibold text-[var(--app-link)] hover:underline">Manage memberships</Link>
            </div>
          </section>

          <section className="app-panel">
            <div className="app-panel-body space-y-3">
              <div className="flex items-center gap-3">
                <MemberAvatar name={user.name} src={user.photoFileId ? `/api/members/${user.id}/photo` : null} size="sm" />
                <div className="min-w-0">
                  <p className="truncate text-[12px] font-semibold text-[var(--app-text)]">{user.name}</p>
                  <p className="truncate text-[10px] text-[var(--app-text-muted)]">{user.campus?.name ?? "Campus"} · {user.academicLevel ? `${user.academicLevel}L` : "Level not set"}</p>
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[11px] font-medium text-[var(--app-text)]">Profile {profileComplete}% complete</p>
                  <Link href="/settings" className="text-[10px] font-semibold text-[var(--app-link)] hover:underline">Edit</Link>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[var(--app-surface-strong)]">
                  <div className="h-full rounded-full bg-[var(--app-brand-solid)]" style={{ width: `${profileComplete}%` }} />
                </div>
              </div>
              {user.tags.length ? (
                <div className="flex flex-wrap gap-1">
                  {user.tags.map((tag) => (
                    <span key={tag.id} className="rounded-md border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-1.5 py-0.5 text-[9.5px] font-medium text-[var(--app-text-secondary)]">
                      {displayUserTag(tag)}
                    </span>
                  ))}
                </div>
              ) : null}
              {unreadCount > 0 ? (
                <Link href="/notifications" className="block text-[10.5px] font-medium text-[var(--app-text-muted)] hover:text-[var(--app-text)]">
                  {unreadCount} unread notification{unreadCount === 1 ? "" : "s"}
                </Link>
              ) : null}
            </div>
          </section>

          {upcomingBirthdays.length > 0 ? (
            <BirthdayWeekPanel members={upcomingBirthdays} hrefFor={birthdayHref} viewAllHref="/birthdays" />
          ) : null}
        </aside>
      </div>
    </div>
  );
}
