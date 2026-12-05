import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, EmptyState, Notice, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { hasAdminAccess } from "@/lib/rbac/authorize";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";

function formatDate(date: Date): string {
  return date.toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" });
}

function formatDateTime(date: Date): string {
  return date.toLocaleString("en-NG", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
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
      take: 3,
    }),
    listAnnouncementsForMember(actor.id),
    prisma.notification.count({ where: { userId: actor.id, readAt: null } }),
    prisma.notification.findMany({ where: { userId: actor.id }, orderBy: { createdAt: "desc" }, take: 3 }),
  ]);

  const pendingApplications = user.unitApplications.length + user.familyApplications.length;
  const profileFields = [user.name, user.phone, user.gender, user.department, user.academicLevel, user.location];
  const profileComplete = Math.round((profileFields.filter(Boolean).length / profileFields.length) * 100);
  const showAdmin = hasAdminAccess(actor);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Member dashboard"
        title={`Welcome, ${user.name.split(" ")[0]}`}
        description={[user.campus?.name, user.department, user.academicLevel ? `${user.academicLevel}L` : null]
          .filter(Boolean)
          .join(" · ")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={user.status} />
            <Link href="/dashboard/programs" className="btn-primary">Upcoming programs</Link>
          </div>
        }
      />

      {notice === "admin_required" ? (
        <Notice tone="error">That area is reserved for authorized administrators.</Notice>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Units" value={user.unitMemberships.length} hint={user.unitApplications.length ? `${user.unitApplications.length} pending` : "Active memberships"} />
        <Stat label="Family" value={user.familyMemberships[0]?.family.identity.name ?? "Not assigned"} hint={user.familyApplications.length ? `${user.familyApplications.length} pending` : user.familyMemberships[0]?.family.campus.key} />
        <Stat label="DCG" value={user.dcgMemberships[0]?.dcgGroup.name ?? "Not joined"} hint={user.campus?.key === "GK" ? "GK campus only" : "Not available on your campus"} />
        <Stat label="Unread notices" value={unreadCount} hint={pendingApplications ? `${pendingApplications} application${pendingApplications === 1 ? "" : "s"} pending` : "You are up to date"} />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card
            title="Your fellowship"
            description="A single view of your campus, family and unit life."
            action={<Link href="/dashboard/memberships" className="text-sm font-semibold text-brand hover:text-brand-dark">Manage memberships</Link>}
          >
            <dl className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-xl bg-slate-50 px-4 py-3">
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Campus</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">{user.campus?.name ?? "Not selected"}</dd>
              </div>
              <div className="rounded-xl bg-slate-50 px-4 py-3">
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Family</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {user.familyMemberships[0]?.family.identity.name ?? "No active family"}
                </dd>
                {user.familyMemberships[0]?.family.identity.level ? (
                  <p className="mt-0.5 text-xs text-slate-500">{user.familyMemberships[0].family.identity.level}L cohort</p>
                ) : null}
              </div>
              <div className="rounded-xl bg-slate-50 px-4 py-3">
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Units</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {user.unitMemberships.length === 0 ? (
                    <span className="text-sm text-slate-500">No active units</span>
                  ) : (
                    user.unitMemberships.map((membership) => (
                      <span key={membership.id} className="rounded-full bg-white px-2.5 py-1 text-xs font-medium text-slate-700 ring-1 ring-slate-200">
                        {membership.unit.name}
                      </span>
                    ))
                  )}
                </dd>
              </div>
              <div className="rounded-xl bg-slate-50 px-4 py-3">
                <dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Applications</dt>
                <dd className="mt-1 text-sm font-semibold text-slate-900">
                  {pendingApplications === 0 ? "None pending" : `${pendingApplications} pending`}
                </dd>
                <p className="mt-0.5 text-xs text-slate-500">Unit and family decisions appear in notifications.</p>
              </div>
            </dl>
            {user.tags.length > 0 ? (
              <div className="mt-4 border-t border-slate-100 pt-4">
                <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Designations</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {user.tags.map((tag) => (
                    <span key={tag.id} className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                      {tag.unit ? tag.unit.headDesignation : tag.family ? `${tag.family.identity.name} ${tag.tag.name}` : tag.tag.name}
                    </span>
                  ))}
                </div>
              </div>
            ) : null}
          </Card>

          <Card
            title="Upcoming programs"
            description="Programs available to your campus, unit, family or DCG."
            action={<Link href="/dashboard/programs" className="text-sm font-semibold text-brand hover:text-brand-dark">View all</Link>}
          >
            {programs.length === 0 ? (
              <EmptyState message="No upcoming programs for you yet." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {programs.map((program) => (
                  <li key={program.id} className="flex flex-wrap items-center justify-between gap-3 py-3 first:pt-0 last:pb-0">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900">{program.title}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {formatDateTime(program.startsAt)}
                        {program.venue ? ` · ${program.venue}` : ""}
                        {program.unit ? ` · ${program.unit.name}` : program.family ? ` · ${program.family.identity.name}` : program.dcgGroup ? ` · ${program.dcgGroup.name}` : ""}
                      </p>
                    </div>
                    <span className="rounded-full bg-slate-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                      {program.scope.toLowerCase()}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card
            title="Recent announcements"
            description="Updates published for your audience."
            action={<Link href="/dashboard/announcements" className="text-sm font-semibold text-brand hover:text-brand-dark">View all</Link>}
          >
            {announcements.length === 0 ? (
              <EmptyState message="No announcements for you yet." />
            ) : (
              <ul className="divide-y divide-slate-100">
                {announcements.slice(0, 4).map((announcement) => (
                  <li key={announcement.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-sm font-semibold text-slate-900">
                      {announcement.isPinned ? "Pinned · " : ""}
                      {announcement.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-500">{announcement.body}</p>
                    <p className="mt-1 text-[11px] text-slate-400">{formatDate(announcement.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card title="Profile strength">
            <div className="flex items-end justify-between gap-3">
              <p className="text-3xl font-bold tracking-tight text-slate-900">{profileComplete}%</p>
              <Link href="/settings" className="text-xs font-semibold text-brand hover:text-brand-dark">Complete profile</Link>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100">
              <div className="h-full rounded-full bg-[var(--nifes-pink)]" style={{ width: `${profileComplete}%` }} />
            </div>
            <p className="mt-3 text-xs leading-5 text-slate-500">
              {profileComplete === 100 ? "Your profile is complete." : "Add your phone, department, level and location so leaders can support you."}
            </p>
          </Card>

          <Card title="Quick actions">
            <div className="grid gap-2">
              {[
                { label: "Apply to a unit", href: "/units" },
                { label: "View my family", href: "/families" },
                { label: "Check in to an event", href: "/attendance/check-in" },
                { label: "Notification settings", href: "/settings" },
              ].map((action) => (
                <Link key={action.href} href={action.href} className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 transition hover:border-brand/30 hover:bg-brand-soft/40 hover:text-brand">
                  {action.label}
                  <span aria-hidden>→</span>
                </Link>
              ))}
              {showAdmin ? (
                <Link href="/admin" className="flex items-center justify-between rounded-xl border border-brand/20 bg-brand-soft/60 px-3 py-2.5 text-sm font-semibold text-brand transition hover:bg-brand-soft">
                  Open administration
                  <span aria-hidden>→</span>
                </Link>
              ) : null}
            </div>
          </Card>

          <Card title="Recent notifications" action={<Link href="/notifications" className="text-xs font-semibold text-brand hover:text-brand-dark">View all</Link>}>
            {recentNotifications.length === 0 ? (
              <EmptyState message="No notifications yet." />
            ) : (
              <ul className="space-y-3">
                {recentNotifications.map((notification) => (
                  <li key={notification.id} className="text-sm">
                    <p className={`font-medium ${notification.readAt ? "text-slate-600" : "text-slate-900"}`}>{notification.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs leading-5 text-slate-500">{notification.body}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Recent attendance">
            {user.attendanceRecords.length === 0 ? (
              <EmptyState message="No attendance records yet." />
            ) : (
              <ul className="space-y-2">
                {user.attendanceRecords.map((record) => (
                  <li key={record.id} className="rounded-xl bg-slate-50 px-3 py-2 text-sm">
                    <p className="font-medium text-slate-800">{record.session.program.title}</p>
                    <p className="text-xs text-slate-500">{formatDate(record.createdAt)} · {record.markedVia.toLowerCase()}</p>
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
