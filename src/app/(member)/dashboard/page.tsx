import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, EmptyState, Notice, StatusBadge } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { richTextToPlainText } from "@/lib/content/rich-text";
import { prisma } from "@/lib/db/client";
import { hasAdminAccess } from "@/lib/rbac/authorize";
import { displayUserTag } from "@/lib/rbac/tag-display";
import { listAnnouncementsForMember } from "@/modules/announcements/announcement.service";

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
    },
  });
  if (!user) redirect("/login");

  const unitIds = user.unitMemberships.map((membership) => membership.unitId);
  const familyIds = user.familyMemberships.map((membership) => membership.familyId);
  const dcgIds = user.dcgMemberships.map((membership) => membership.dcgGroupId);

  const [programs, announcements, unreadCount] = await Promise.all([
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
  ]);

  const pendingApplications = user.unitApplications.length + user.familyApplications.length;
  const profileFields = [user.name, user.phone, user.gender, user.department, user.academicLevel, user.location];
  const profileComplete = Math.round((profileFields.filter(Boolean).length / profileFields.length) * 100);
  const showAdmin = hasAdminAccess(actor);
  const family = user.familyMemberships[0]?.family;
  const dcg = user.dcgMemberships[0]?.dcgGroup;
  const activeGroupCount = user.unitMemberships.length + user.familyMemberships.length + user.dcgMemberships.length;
  const locationSummary = [user.campus?.name, user.department, user.academicLevel ? `${user.academicLevel}L` : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="space-y-6">
      {notice === "admin_required" ? (
        <Notice tone="error">That area is reserved for authorized administrators.</Notice>
      ) : null}

      <section className="surface-card relative overflow-hidden rounded-2xl p-5 sm:p-7">
        <div className="pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full bg-[var(--app-brand-soft)] blur-3xl" aria-hidden />
        <div className="relative flex flex-col justify-between gap-5 md:flex-row md:items-end">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[var(--app-accent-text)]">Member portal</p>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-3xl">
              Welcome back, {user.name.split(" ")[0]}
            </h1>
            <p className="mt-2 text-sm text-[var(--app-text-muted)]">
              {locationSummary || "A quick look at what’s happening in your fellowship."}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2">
              <StatusBadge status={user.status} />
              {family ? (
                <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-secondary)] ring-1 ring-inset ring-[var(--app-border)]">
                  {family.identity.name} family
                </span>
              ) : null}
              {dcg ? (
                <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-secondary)] ring-1 ring-inset ring-[var(--app-border)]">
                  DCG · {dcg.name}
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href="/dashboard/programs" className="btn-primary">Explore programs</Link>
            <Link href="/profile" className="btn-secondary">My profile</Link>
            {showAdmin ? <Link href="/admin" className="btn-secondary">Admin workspace</Link> : null}
          </div>
        </div>
      </section>

      <section aria-label="At a glance" className="grid gap-3 sm:grid-cols-3">
        {[
          { label: "Upcoming programs", value: programs.length, hint: "In your personal feed", href: "/dashboard/programs" },
          { label: "Active groups", value: activeGroupCount, hint: "Units, family and DCG", href: "/dashboard/memberships" },
          { label: "Unread updates", value: unreadCount, hint: unreadCount ? "Catch up when you’re ready" : "You’re all caught up", href: "/notifications" },
        ].map((item) => (
          <Link
            key={item.label}
            href={item.href}
            className="surface-card rounded-2xl px-4 py-4 transition hover:-translate-y-0.5 hover:border-[var(--app-brand-solid)]/30 hover:shadow-md sm:px-5"
          >
            <div className="flex items-center justify-between gap-3">
              <p className="text-xs font-semibold text-[var(--app-text-muted)]">{item.label}</p>
              <span className="text-sm text-[var(--app-text-subtle)]" aria-hidden>↗</span>
            </div>
            <p className="mt-2 text-2xl font-bold tracking-tight text-[var(--app-text)]">{item.value}</p>
            <p className="mt-1 text-xs text-[var(--app-text-muted)]">{item.hint}</p>
          </Link>
        ))}
      </section>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <Card
            title="Coming up"
            description="The next programs for your campus and communities."
            action={<Link href="/dashboard/programs" className="text-sm font-semibold text-[var(--app-link)] hover:underline">All programs</Link>}
          >
            {programs.length === 0 ? (
              <EmptyState title="Nothing scheduled just yet" message="When a campus or group program is published, you’ll find it here." />
            ) : (
              <ul className="divide-y divide-[var(--app-border)]">
                {programs.map((program, index) => {
                  const date = dayParts(program.startsAt);
                  return (
                    <li key={program.id} className={`flex gap-3 py-3 first:pt-0 last:pb-0 ${index === 0 ? "rounded-xl bg-[var(--app-surface-muted)] px-3" : ""}`}>
                      <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-[var(--app-brand-soft)] text-center leading-none">
                        <span className="block text-sm font-extrabold text-[var(--app-brand-text)]">{date.day}</span>
                        <span className="mt-0.5 block text-[9px] font-bold tracking-wide text-[var(--app-brand-text)]">{date.month}</span>
                      </div>
                      <div className="min-w-0 flex-1 py-0.5">
                        <p className="truncate text-sm font-semibold text-[var(--app-text)]">{program.title}</p>
                        <p className="mt-0.5 text-xs leading-5 text-[var(--app-text-muted)]">
                          {formatDateTime(program.startsAt)} WAT{program.venue ? ` · ${program.venue}` : ""}
                        </p>
                        <p className="mt-1 text-[10px] font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">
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
            title="Latest announcements"
            description="Updates shared with your audience."
            action={<Link href="/dashboard/announcements" className="text-sm font-semibold text-[var(--app-link)] hover:underline">All updates</Link>}
          >
            {announcements.length === 0 ? (
              <EmptyState message="There are no announcements for you yet." />
            ) : (
              <ul className="divide-y divide-[var(--app-border)]">
                {announcements.slice(0, 4).map((announcement) => (
                  <li key={announcement.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-start justify-between gap-3">
                      <p className="text-sm font-semibold text-[var(--app-text)]">{announcement.title}</p>
                      {announcement.isPinned ? (
                        <span className="shrink-0 rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">Pinned</span>
                      ) : null}
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--app-text-muted)]">{richTextToPlainText(announcement.body, 180)}</p>
                    <p className="mt-1 text-[11px] text-[var(--app-text-subtle)]">{formatDate(announcement.createdAt)}</p>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-5">
          <Card title="Your communities" description="A snapshot of where you belong.">
            <dl className="space-y-3 text-sm">
              <div>
                <dt className="text-xs text-[var(--app-text-muted)]">Campus</dt>
                <dd className="mt-0.5 font-semibold text-[var(--app-text)]">{user.campus?.name ?? "Not selected"}</dd>
              </div>
              {family ? (
                <div>
                  <dt className="text-xs text-[var(--app-text-muted)]">Family</dt>
                  <dd className="mt-0.5 font-semibold text-[var(--app-text)]">{family.identity.name} · {family.identity.level}L</dd>
                </div>
              ) : null}
              <div>
                <dt className="text-xs text-[var(--app-text-muted)]">{user.unitMemberships.length === 1 ? "Unit" : "Units"}</dt>
                <dd className="mt-1 flex flex-wrap gap-1.5">
                  {user.unitMemberships.length === 0 ? (
                    <span className="text-sm text-[var(--app-text-secondary)]">No active units</span>
                  ) : user.unitMemberships.map((membership) => (
                    <span key={membership.id} className="rounded-full bg-[var(--app-surface-muted)] px-2.5 py-1 text-xs font-medium text-[var(--app-text-secondary)]">
                      {membership.unit.name}
                    </span>
                  ))}
                </dd>
              </div>
              {user.tags.length > 0 ? (
                <div className="border-t border-[var(--app-border)] pt-3">
                  <dt className="text-xs text-[var(--app-text-muted)]">Designations</dt>
                  <dd className="mt-2 flex flex-wrap gap-1.5">
                    {user.tags.map((tag) => (
                      <span key={tag.id} className="rounded-full bg-[var(--app-brand-soft)] px-2.5 py-1 text-xs font-semibold text-[var(--app-brand-text)]">
                        {displayUserTag(tag)}
                      </span>
                    ))}
                  </dd>
                </div>
              ) : null}
            </dl>
            <Link href="/dashboard/memberships" className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-[var(--app-link)] hover:underline">
              View memberships <span aria-hidden>→</span>
            </Link>
          </Card>

          <Card title="Applications" description="Requests waiting for a decision.">
            {pendingApplications === 0 ? (
              <p className="text-sm text-[var(--app-text-muted)]">You have no pending applications.</p>
            ) : (
              <ul className="space-y-2">
                {user.unitApplications.map((application) => (
                  <li key={application.id} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--app-surface-muted)] px-3 py-2.5 text-sm">
                    <span className="text-[var(--app-text-secondary)]">{application.unit.name}</span>
                    <StatusBadge status={application.status} />
                  </li>
                ))}
                {user.familyApplications.map((application) => (
                  <li key={application.id} className="flex items-center justify-between gap-2 rounded-xl bg-[var(--app-surface-muted)] px-3 py-2.5 text-sm">
                    <span className="text-[var(--app-text-secondary)]">{application.family.identity.name} family</span>
                    <StatusBadge status={application.status} />
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card title="Profile progress">
            <div className="flex items-end justify-between gap-3">
              <p className="text-3xl font-bold tracking-tight text-[var(--app-text)]">{profileComplete}%</p>
              <Link href="/settings" className="text-xs font-semibold text-[var(--app-link)] hover:underline">Update details</Link>
            </div>
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--app-surface-strong)]">
              <div className="h-full rounded-full bg-[var(--app-accent)]" style={{ width: `${profileComplete}%` }} />
            </div>
            <p className="mt-3 text-xs leading-5 text-[var(--app-text-muted)]">
              {profileComplete === 100 ? "Your profile is complete." : "Add your phone, department, level and location so leaders can support you."}
            </p>
          </Card>

          <Card title="Quick links">
            <div className="grid gap-1">
              {[
                { label: "Check in to an event", href: "/attendance/check-in" },
                { label: "Explore units", href: "/units" },
                { label: "Notification settings", href: "/settings" },
              ].map((item) => (
                <Link key={item.label} href={item.href} className="flex items-center justify-between rounded-lg px-2.5 py-2 text-sm font-medium text-[var(--app-text-secondary)] transition hover:bg-[var(--app-surface-muted)] hover:text-[var(--app-text)]">
                  {item.label}<span aria-hidden className="text-[var(--app-text-subtle)]">→</span>
                </Link>
              ))}
            </div>
          </Card>
        </aside>
      </div>
    </div>
  );
}
