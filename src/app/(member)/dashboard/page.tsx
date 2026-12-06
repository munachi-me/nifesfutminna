import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, EmptyState, Notice, StatusBadge } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { richTextToPlainText } from "@/lib/content/rich-text";
import { prisma } from "@/lib/db/client";
import { hasAdminAccess } from "@/lib/rbac/authorize";
import { displayUserTag } from "@/lib/rbac/tag-display";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";
import { MEMBER_VISIBLE_ATTENDANCE_STATUS } from "@/modules/attendance/attendance.rules";

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(date: Date): string {
  return date.toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function dayParts(date: Date): { day: string; month: string } {
  return {
    day: date.toLocaleDateString("en-NG", { day: "2-digit" }),
    month: date.toLocaleDateString("en-NG", { month: "short" }).toUpperCase(),
  };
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
      tags: { include: { tag: true, unit: true, family: { include: { identity: true } } } },
      familyApplications: { where: { status: "PENDING" }, include: { family: { include: { identity: true } } } },
      unitApplications: { where: { status: "PENDING" }, include: { unit: true } },
      attendanceRecords: {
        where: { status: MEMBER_VISIBLE_ATTENDANCE_STATUS },
        include: { session: { include: { program: true } } },
        orderBy: { createdAt: "desc" },
        take: 3,
      },
    },
  });
  if (!user) redirect("/login");

  const unitIds = user.unitMemberships.map((membership) => membership.unitId);
  const familyIds = user.familyMemberships.map((membership) => membership.familyId);
  const dcgIds = user.dcgMemberships.map((membership) => membership.dcgGroupId);

  const [programs, announcements, unreadCount, recentNotifications] = await Promise.all([
    prisma.program.findMany({
      where: {
        status: { in: ["SCHEDULED", "ONGOING"] },
        startsAt: { gte: new Date() },
        OR: [
          { scope: "CAMPUS", campusId: user.campusId ?? "none" },
          { scope: "UNIT", unitId: { in: unitIds.length ? unitIds : ["none"] } },
          { scope: "FAMILY", familyId: { in: familyIds.length ? familyIds : ["none"] } },
          { scope: "DCG", dcgGroupId: { in: dcgIds.length ? dcgIds : ["none"] } },
        ],
      },
      include: { unit: true, family: { include: { identity: true } }, dcgGroup: true },
      orderBy: { startsAt: "asc" },
      take: 4,
    }),
    listAnnouncementsForMember(actor.id),
    prisma.notification.count({ where: { userId: actor.id, readAt: null } }),
    prisma.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 4 }),
  ]);

  const pendingApplications = user.unitApplications.length + user.familyApplications.length;
  const profileFields = [user.name, user.phone, user.gender, user.department, user.academicLevel, user.location];
  const profileComplete = Math.round((profileFields.filter(Boolean).length / profileFields.length) * 100);
  const showAdmin = hasAdminAccess(actor);
  const family = user.familyMemberships[0]?.family;
  const dcg = user.dcgMemberships[0]?.dcgGroup;

  return (
    <div className="space-y-6">
      {notice === "admin_required" ? (
        <Notice tone="error">That area is reserved for authorized administrators.</Notice>
      ) : null}

      <section className="surface-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <div
          className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[var(--app-brand-soft)] blur-3xl"
          aria-hidden
        />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[var(--app-accent-text)]">
              Member portal
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-3xl">
              Welcome back, {user.name.split(" ")[0]}
            </h1>
            <p className="mt-2 text-sm text-[var(--app-text-muted)]">
              {[user.campus?.name, user.department, user.academicLevel ? `${user.academicLevel}L` : null]
                .filter(Boolean)
                .join(" · ") || "Complete your profile to personalise your portal."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <StatusBadge status={user.status} />
              {family ? (
                <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-secondary)] ring-1 ring-inset ring-[var(--app-border)]">
                  {family.identity.name} family
                </span>
              ) : null}
              <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-secondary)] ring-1 ring-inset ring-[var(--app-border)]">
                {user.unitMemberships.length} {user.unitMemberships.length === 1 ? "unit" : "units"}
              </span>
              {dcg ? (
                <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-secondary)] ring-1 ring-inset ring-[var(--app-border)]">
                  DCG · {dcg.name}
                </span>
              ) : null}
              {unreadCount > 0 ? (
                <Link href="/notifications" className="rounded-full bg-[var(--app-brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--app-brand-text)]">
                  {unreadCount} unread {unreadCount === 1 ? "notice" : "notices"}
                </Link>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/programs" className="btn-primary">Upcoming programs</Link>
            <Link href="/profile" className="btn-secondary">My profile</Link>
            {showAdmin ? <Link href="/admin" className="btn-secondary">Administration</Link> : null}
          </div>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card
            title="Upcoming for you"
            description="Campus, unit, family and DCG programs in one place."
            action={<Link href="/dashboard/programs" className="text-sm font-semibold text-[var(--app-link)] hover:underline">View all</Link>}
          >
            {programs.length === 0 ? (
              <EmptyState title="No upcoming programs" message="New programs will appear here when your campus or groups publish them." />
            ) : (
              <ul className="divide-y divide-[var(--app-border)]">
                {programs.map((program) => {
                  const date = dayParts(program.startsAt);
                  return (
                    <li key={program.id} className="flex gap-3 py-3 first:pt-0 last:pb-0">
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--app-brand-soft)] text-center leading-none">
                        <span className="block text-sm font-extrabold text-[var(--app-brand-text)]">{date.day}</span>
                        <span className="mt-0.5 block text-[9px] font-bold tracking-wide text-[var(--app-brand-text)]">{date.month}</span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-[var(--app-text)]">{program.title}</p>
                        <p className="mt-0.5 text-xs leading-5 text-[var(--app-text-muted)]">
                          {formatDateTime(program.startsAt)}
                          {program.venue ? ` · ${program.venue}` : ""}
                        </p>
                        <p className="mt-1 text-[11px] font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">
                          {program.unit?.name ?? program.family?.identity.name ?? program.dcgGroup?.name ?? "Campus"}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>

          <Card
            title="Announcements"
            description="Updates published for your audience."
            action={<Link href="/dashboard/announcements" className="text-sm font-semibold text-[var(--app-link)] hover:underline">View all</Link>}
          >
            {announcements.length === 0 ? (
              <EmptyState message="No announcements for you yet." />
            ) : (
              <ul className="divide-y divide-[var(--app-border)]">
                {announcements.slice(0, 4).map((announcement) => (
                  <li key={announcement.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-[var(--app-text)]">{announcement.title}</p>
                      {announcement.isPinned ? (
                        <span className="shrink-0 rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">
                          Pinned
                        </span>
                      ) : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--app-text-muted)]">{richTextToPlainText(announcement.body, 180)}</p>
                    <p className="mt-1 text-[11px] text-[var(--app-text-subtle)]">{formatDate(announcement.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Recent attendance" description="Your personal attendance history.">
            {user.attendanceRecords.length === 0 ? (
              <EmptyState message="No attendance records yet. Check in at your next program." />
            ) : (
              <ul className="space-y-2">
                {user.attendanceRecords.map((record) => (
                  <li key={record.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-[var(--app-surface-muted)] px-3 py-2.5 text-sm">
                    <span className="font-medium text-[var(--app-text-secondary)]">{record.session.program.title}</span>
                    <span className="text-xs text-[var(--app-text-muted)]">{formatDate(record.createdAt)} · {record.markedVia.toLowerCase()}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card title="Your fellowship" description="The groups you currently belong to.">
            <dl className="space-y-3 text-sm">
              <div className="rounded-xl bg-[var(--app-surface-muted)] px-3 py-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Campus</dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text)]">{user.campus?.name ?? "Not selected"}</dd>
              </div>
              <div className="rounded-xl bg-[var(--app-surface-muted)] px-3 py-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">My family</dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text)]">{family ? `${family.identity.name} (${family.identity.level}L)` : "No active family"}</dd>
              </div>
              <div className="rounded-xl bg-[var(--app-surface-muted)] px-3 py-2.5">
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">My unit{user.unitMemberships.length === 1 ? "" : "s"}</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {user.unitMemberships.length === 0 ? (
                    <span className="text-sm text-[var(--app-text-muted)]">No active units</span>
                  ) : (
                    user.unitMemberships.map((membership) => (
                      <span key={membership.id} className="rounded-full bg-[var(--app-surface)] px-2.5 py-1 text-xs font-medium text-[var(--app-text-secondary)] ring-1 ring-[var(--app-border)]">
                        {membership.unit.name}
                      </span>
                    ))
                  )}
                </dd>
              </div>
              {dcg ? (
                <div className="rounded-xl bg-[var(--app-surface-muted)] px-3 py-2.5">
                  <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">DCG</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--app-text)]">{dcg.name}</dd>
                </div>
              ) : null}
            </dl>
            {user.tags.length > 0 ? (
              <div className="mt-4 border-t border-[var(--app-border)] pt-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Designations</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {user.tags.map((tag) => (
                    <span key={tag.id} className="rounded-full bg-[var(--app-brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--app-brand-text)]">
                      {displayUserTag(tag)}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
            <Link href="/dashboard/memberships" className="mt-4 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
              Manage memberships →
            </Link>
          </Card>

          <Card title="Profile strength">
            <div className="flex items-end justify-between gap-3">
              <p className="text-3xl font-bold tracking-tight text-[var(--app-text)]">{profileComplete}%</p>
              <Link href="/settings" className="text-xs font-semibold text-[var(--app-link)] hover:underline">Complete profile</Link>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--app-surface-strong)]">
              <div className="h-full rounded-full bg-[var(--app-accent)]" style={{ width: `${profileComplete}%` }} />
            </div>
            <p className="mt-3 text-xs leading-5 text-[var(--app-text-muted)]">
              {profileComplete === 100 ? "Your profile is complete." : "Add your phone, department, level and location so leaders can support you."}
            </p>
          </Card>

          <Card title="Pending applications" description="Requests waiting for a decision.">
            {pendingApplications === 0 ? (
              <p className="text-sm text-[var(--app-text-muted)]">No pending unit or family applications.</p>
            ) : (
              <ul className="space-y-2 text-sm">
                {user.unitApplications.map((application) => (
                  <li key={application.id} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--app-surface-muted)] px-3 py-2">
                    <span className="text-[var(--app-text-secondary)]">{application.unit.name}</span>
                    <StatusBadge status={application.status} />
                  </li>
                ))}
                {user.familyApplications.map((application) => (
                  <li key={application.id} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--app-surface-muted)] px-3 py-2">
                    <span className="text-[var(--app-text-secondary)]">{application.family.identity.name} family</span>
                    <StatusBadge status={application.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Quick actions">
            <div className="grid gap-2">
              {[
                { label: "Apply to a unit", href: "/units" },
                { label: "View my family", href: "/families" },
                { label: "Check in to an event", href: "/attendance/check-in" },
                { label: "Notification settings", href: "/settings" },
              ].map((action) => (
                <Link key={action.href} href={action.href} className="flex items-center justify-between rounded-xl border border-[var(--app-border)] px-3 py-2.5 text-sm font-medium text-[var(--app-text-secondary)] transition hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)] hover:text-[var(--app-brand-text)]">
                  {action.label}
                  <span aria-hidden>→</span>
                </Link>
              ))}
            </div>
          </Card>

          <Card title="Recent notifications" action={<Link href="/notifications" className="text-xs font-semibold text-[var(--app-link)] hover:underline">View all</Link>}>
            {recentNotifications.length === 0 ? (
              <EmptyState message="No notifications yet." />
            ) : (
              <ul className="space-y-3">
                {recentNotifications.map((notification) => (
                  <li key={notification.id} className="text-sm">
                    <p className={`font-medium ${notification.readAt ? "text-[var(--app-text-muted)]" : "text-[var(--app-text)]"}`}>{notification.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-[var(--app-text-muted)]">{notification.body}</p>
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
