import Link from "next/link";
import { getOrdinaryAdminSessionView } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import {
  can,
  campusIdsFor,
  familyIdsFor,
  hasPermissionAssignment,
  unitIdsFor,
} from "@/lib/rbac/authorize";
import { canAccessPrayerRequests, listPrayerRequests } from "@/modules/prayer/prayer.service";
import { BirthdayTodayStrip, BirthdayWeekPanel } from "@/components/birthdays/BirthdayMemberCard";
import { getAdminBirthdayView } from "@/modules/birthdays/birthday.service";
import { campusShortName } from "@/lib/campus-label";

const CAMPUS_ADMIN_PERMISSIONS = [
  "members:read",
  "members:read.contact",
  "members:read.brothers",
  "members:read.sisters",
  "units:manage",
  "units:membership.decide",
  "families:manage",
  "families:membership.decide",
  "leadership:manage",
  "dcg:manage",
  "programs:manage",
  "announcements:manage",
  "attendance:manage",
  "services:manage",
  "services:review",
  "audit:read",
  "accounts:deletion.review",
] as const;

function Metric({ label, value, href, hint }: { label: string; value: number; href?: string; hint?: string }) {
  const body = (
    <>
      <p className="app-metric-label">{label}</p>
      <p className="app-metric-value">{value}</p>
      {hint ? <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">{hint}</p> : null}
    </>
  );
  return href ? (
    <Link href={href} className="app-metric block transition-colors hover:border-[var(--app-border-strong)]">{body}</Link>
  ) : (
    <div className="app-metric">{body}</div>
  );
}

function formatWhen(date: Date): string {
  return date.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Africa/Lagos",
  });
}

export default async function AdminOverview() {
  const session = await getOrdinaryAdminSessionView();
  if (!session) return null;
  const actor = session.actor;

  const system = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, [...CAMPUS_ADMIN_PERMISSIONS]);
  const unitIds = unitIdsFor(actor, ["units:manage", "units:membership.decide", "attendance:manage", "announcements:manage", "programs:manage"]);
  const familyIds = familyIdsFor(actor, ["families:manage", "families:membership.decide", "attendance:manage", "announcements:manage", "programs:manage"]);
  const canServices = hasPermissionAssignment(actor, ["services:manage", "services:review"]);
  const canDeletion = hasPermissionAssignment(actor, ["accounts:deletion.review"]) || system;
  const canAudit = hasPermissionAssignment(actor, ["audit:read"]);
  const canReviewApplications = hasPermissionAssignment(actor, ["units:membership.decide", "families:membership.decide"]);
  const canPrayer = await canAccessPrayerRequests(actor);
  const prayerResult = canPrayer ? await listPrayerRequests(actor, { status: "NEW" }) : null;
  const prayerPending = prayerResult?.ok ? prayerResult.items.length : 0;
  const canReadBirthdays = hasPermissionAssignment(actor, ["members:read", "members:read.brothers", "members:read.sisters"]);

  const [campuses, unitApplications, familyApplications, serviceRequests, deletionRequests, recentAudit, nextPrograms, upcomingProgramCount] = await Promise.all([
    prisma.campus.findMany({
      where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } },
      include: { _count: { select: { members: true, units: true, campusFamilies: true } } },
      orderBy: { sortOrder: "asc" },
    }),
    prisma.unitMembershipApplication.count({
      where: {
        status: "PENDING",
        ...(system ? {} : { OR: [
          ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
          ...(campusIds.length ? [{ unit: { campusId: { in: campusIds } } }] : []),
        ] }),
      },
    }),
    prisma.familyMembershipApplication.count({
      where: {
        status: "PENDING",
        ...(system ? {} : { OR: [
          ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
          ...(campusIds.length ? [{ family: { campusId: { in: campusIds } } }] : []),
        ] }),
      },
    }),
    canServices
      ? prisma.serviceRequest.count({
          where: {
            status: { in: ["SUBMITTED", "UNDER_REVIEW"] },
            ...(system ? {} : { OR: [
              ...(unitIds.length ? [{ assignedUnitId: { in: unitIds } }] : []),
              ...(campusIds.length ? [{ serviceType: { unit: { campusId: { in: campusIds } } } }] : []),
            ] }),
          },
        })
      : Promise.resolve(0),
    canDeletion
      ? prisma.accountDeletionRequest.count({
          where: { status: "PENDING", ...(system ? {} : { user: { campusId: { in: campusIds.length ? campusIds : ["none"] } } }) },
        })
      : Promise.resolve(0),
    canAudit
      ? prisma.auditLog.findMany({
          where: system ? {} : { actor: { campusId: { in: campusIds.length ? campusIds : ["none"] } } },
          include: { actor: { select: { name: true } } },
          orderBy: { createdAt: "desc" },
          take: 6,
        })
      : Promise.resolve([]),
    prisma.program.findMany({
      where: {
        status: { in: ["SCHEDULED", "ONGOING"] },
        startsAt: { gte: new Date() },
        ...(system ? {} : { OR: [
          ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
          ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
        ] }),
      },
      include: {
        campus: { select: { key: true } },
        unit: { select: { name: true } },
        family: { select: { identity: { select: { name: true } } } },
      },
      orderBy: { startsAt: "asc" },
      take: 5,
    }),
    prisma.program.count({
      where: {
        status: { in: ["SCHEDULED", "ONGOING"] },
        startsAt: { gte: new Date() },
        ...(system ? {} : { OR: [
          ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
          ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
        ] }),
      },
    }),
  ]);

  const birthdays = canReadBirthdays ? await getAdminBirthdayView(actor) : null;

  const scopedUnits = unitIds.length
    ? await prisma.unit.findMany({
        where: { id: { in: unitIds } },
        include: { campus: true, _count: { select: { memberships: true } } },
        orderBy: { name: "asc" },
      })
    : [];
  const scopedFamilies = familyIds.length
    ? await prisma.campusFamily.findMany({
        where: { id: { in: familyIds } },
        include: { campus: true, identity: true, _count: { select: { memberships: true } } },
        orderBy: { academicLevel: "asc" },
      })
    : [];

  const actionItems = [
    ...(canReviewApplications
      ? [{ label: "Membership applications", value: unitApplications + familyApplications, href: "/admin/applications", detail: "Awaiting a decision" }]
      : []),
    ...(canServices ? [{ label: "Service requests", value: serviceRequests, href: "/admin/services", detail: "Open in your scope" }] : []),
    ...(canDeletion ? [{ label: "Deletion reviews", value: deletionRequests, href: "/admin/account-deletion-requests", detail: "Pending review" }] : []),
    ...(hasPermissionAssignment(actor, ["programs:manage", "programs:approve"])
      ? [{ label: "Upcoming programs", value: upcomingProgramCount, href: "/admin/programs", detail: "Published in your scope" }]
      : []),
    ...(canPrayer ? [{ label: "Prayer requests", value: prayerPending, href: "/admin/prayer-requests", detail: "New and awaiting response" }] : []),
  ];

  const scopeSummary = [
    ...campuses.map((campus) => `${campusShortName(campus.name)}: ${campus._count.members} members`),
    ...(scopedUnits.length ? [`${scopedUnits.length} unit${scopedUnits.length === 1 ? "" : "s"}`] : []),
    ...(scopedFamilies.length ? [`${scopedFamilies.length} forum${scopedFamilies.length === 1 ? "" : "s"}`] : []),
  ];

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--app-text-subtle)]">
            Administrative workspace
          </p>
          <h1 className="mt-0.5 text-xl font-semibold tracking-tight text-[var(--app-text)] sm:text-[22px]">Overview</h1>
          <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
            {session.roleLabel}{session.user?.campusName ? ` · ${campusShortName(session.user.campusName)}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canReviewApplications ? <Link href="/admin/applications" className="btn-primary">Review applications</Link> : null}
        </div>
      </header>


      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {actionItems.map((item) => <Metric key={item.label} {...item} />)}
        {birthdays ? <Metric label="Birthdays today" value={birthdays.today.length} href="/admin/birthdays" hint={birthdays.today.length ? "Celebrating today" : "No birthdays today"} /> : null}
      </div>

      {birthdays ? (
        <>
          <BirthdayTodayStrip
            members={birthdays.today}
            hrefFor={(member) => `/admin/members/${member.id}`}
            showCampus={birthdays.campusKeys.length > 1}
          />
          <BirthdayWeekPanel
            members={birthdays.week.filter((member) => member.occurrenceLabel !== "Today")}
            hrefFor={(member) => `/admin/members/${member.id}`}
            viewAllHref="/admin/birthdays"
            showCampus={birthdays.campusKeys.length > 1}
          />
        </>
      ) : null}

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-4">
          <section className="app-panel" aria-labelledby="queue-heading">
            <div className="app-panel-header">
              <div>
                <h2 id="queue-heading" className="app-panel-title">Action queue</h2>
                <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">Items that need a decision or follow-up.</p>
              </div>
            </div>
            {actionItems.length === 0 ? (
              <div className="app-empty">No action areas are available in your current scope.</div>
            ) : (
              <ul>
                {actionItems.map((item) => (
                  <li key={item.label} className="app-list-row">
                    <div className="min-w-0 flex-1">
                      <Link href={item.href} className="text-[13px] font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">{item.label}</Link>
                      <p className="mt-0.5 text-[11px] text-[var(--app-text-muted)]">{item.detail}</p>
                    </div>
                    <span className={`text-sm font-semibold ${item.value > 0 ? "text-[var(--app-text)]" : "text-[var(--app-text-subtle)]"}`}>{item.value}</span>
                    <Link href={item.href} className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">Open</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="app-panel" aria-labelledby="programs-heading">
            <div className="app-panel-header">
              <h2 id="programs-heading" className="app-panel-title">Upcoming programs</h2>
              <Link href="/admin/programs" className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">All programs</Link>
            </div>
            {nextPrograms.length === 0 ? (
              <div className="app-empty">No upcoming programs in your scope.</div>
            ) : (
              <ul>
                {nextPrograms.map((program) => (
                  <li key={program.id} className="app-list-row">
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[var(--app-text)]">{program.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-[var(--app-text-muted)]">
                        {formatWhen(program.startsAt)} WAT · {program.family?.identity.name ?? program.unit?.name ?? program.campus?.key ?? "Campus"}
                      </p>
                    </div>
                    <Link href={`/admin/attendance?program=${program.id}`} className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">Attendance</Link>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {canAudit ? (
            <section className="app-panel" aria-labelledby="activity-heading">
              <div className="app-panel-header">
                <h2 id="activity-heading" className="app-panel-title">Recent activity</h2>
                <Link href="/admin/audit" className="text-[11px] font-semibold text-[var(--app-link)] hover:underline">Audit log</Link>
              </div>
              {recentAudit.length === 0 ? (
                <div className="app-empty">No recent activity in your scope.</div>
              ) : (
                <ul>
                  {recentAudit.map((entry) => (
                    <li key={entry.id} className="app-list-row">
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[12px] text-[var(--app-text-secondary)]">{entry.action.replaceAll(".", " ").replaceAll("_", " ")}</p>
                        <p className="mt-0.5 text-[10px] text-[var(--app-text-subtle)]">{entry.actor?.name ?? "System"}</p>
                      </div>
                      <span className="shrink-0 text-[10px] text-[var(--app-text-subtle)]">{entry.createdAt.toISOString().slice(0, 10)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : null}
        </div>

        <aside className="space-y-4">
          <section className="app-panel">
            <div className="app-panel-header"><h2 className="app-panel-title">Your scope</h2></div>
            <div className="app-panel-body space-y-3">
              {scopeSummary.length ? (
                <ul className="space-y-1.5 text-xs text-[var(--app-text-secondary)]">
                  {scopeSummary.map((item) => <li key={item}>{item}</li>)}
                </ul>
              ) : (
                <p className="text-xs text-[var(--app-text-muted)]">System-wide scope.</p>
              )}
              <p className="border-t border-[var(--app-border)] pt-3 text-[10px] leading-4 text-[var(--app-text-subtle)]">
                Server-checked access. Titles identify roles; they do not grant permissions.
              </p>
            </div>
          </section>

          <section className="app-panel">
            <div className="app-panel-header"><h2 className="app-panel-title">Quick actions</h2></div>
            <div className="grid gap-1 p-2">
              {hasPermissionAssignment(actor, ["announcements:manage"]) ? <Link href="/admin/announcements" className="app-menu-item">Publish announcement</Link> : null}
              {hasPermissionAssignment(actor, ["programs:manage"]) ? <Link href="/admin/programs" className="app-menu-item">Create program</Link> : null}
              {hasPermissionAssignment(actor, ["attendance:manage"]) ? <Link href="/admin/attendance" className="app-menu-item">Open attendance</Link> : null}
              {hasPermissionAssignment(actor, ["members:read", "members:read.brothers", "members:read.sisters"]) ? <Link href="/admin/members" className="app-menu-item">Find a member</Link> : null}
              {canReadBirthdays ? <Link href="/admin/birthdays" className="app-menu-item">Birthdays</Link> : null}
            </div>
          </section>

          {campuses.length > 0 ? (
            <section className="app-panel">
              <div className="app-panel-header"><h2 className="app-panel-title">Campuses</h2></div>
              <ul>
                {campuses.map((campus) => (
                  <li key={campus.id} className="app-list-row">
                    <Link href={`/admin/campuses/${campus.key.toLowerCase()}`} className="min-w-0 flex-1 text-[12px] font-medium text-[var(--app-text)] hover:text-[var(--app-link)]">{campusShortName(campus.name)}</Link>
                    <span className="text-[10px] text-[var(--app-text-subtle)]">{campus._count.members} members</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {scopedUnits.length > 0 || scopedFamilies.length > 0 ? (
            <section className="app-panel">
              <div className="app-panel-header"><h2 className="app-panel-title">Assigned groups</h2></div>
              <ul>
                {scopedFamilies.map((family) => (
                  <li key={family.id} className="app-list-row">
                    <Link href={`/admin/families/${family.id}`} className="min-w-0 flex-1 truncate text-[12px] font-medium text-[var(--app-text)] hover:text-[var(--app-link)]">{family.identity.name} ({family.academicLevel}L)</Link>
                    <span className="text-[10px] text-[var(--app-text-subtle)]">{family._count.memberships} members</span>
                  </li>
                ))}
                {scopedUnits.map((unit) => (
                  <li key={unit.id} className="app-list-row">
                    <Link href={`/admin/units/${unit.id}`} className="min-w-0 flex-1 truncate text-[12px] font-medium text-[var(--app-text)] hover:text-[var(--app-link)]">{unit.name}</Link>
                    <span className="text-[10px] text-[var(--app-text-subtle)]">{unit._count.memberships} members</span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
