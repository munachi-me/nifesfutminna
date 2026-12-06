import Link from "next/link";
import { getAdminSessionView } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Stat } from "@/components/ui";
import {
  can,
  campusIdsFor,
  familyIdsFor,
  hasPermissionAssignment,
  unitIdsFor,
} from "@/lib/rbac/authorize";

function OverviewMetric({
  label,
  value,
  hint,
  href,
}: {
  label: string;
  value: number;
  hint: string;
  href?: string;
}) {
  const content = (
    <>
      <p className="text-xs font-semibold text-[var(--app-text-muted)]">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-[var(--app-text)]">{value}</p>
      <p className="mt-1 text-xs leading-5 text-[var(--app-text-muted)]">{hint}</p>
      {href ? <span className="absolute right-4 top-4 text-sm text-[var(--app-text-subtle)]" aria-hidden>↗</span> : null}
    </>
  );
  const className = "surface-card relative block rounded-2xl px-4 py-4 transition sm:px-5";
  return href ? (
    <Link href={href} className={`${className} hover:-translate-y-0.5 hover:border-[var(--app-brand-solid)]/30 hover:shadow-md`}>
      {content}
    </Link>
  ) : (
    <div className={className}>{content}</div>
  );
}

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

export default async function AdminOverview() {
  const session = await getAdminSessionView();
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

  const [campuses, unitApplications, familyApplications, serviceRequests, deletionRequests, recentAudit, upcomingPrograms] = await Promise.all([
    prisma.campus.findMany({
      where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } },
      include: { _count: { select: { members: true, units: true, campusFamilies: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.unitMembershipApplication.count({
      where: {
        status: "PENDING",
        ...(system
          ? {}
          : {
              OR: [
                ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
                ...(campusIds.length ? [{ unit: { campusId: { in: campusIds } } }] : []),
              ],
            }),
      },
    }),
    prisma.familyMembershipApplication.count({
      where: {
        status: "PENDING",
        ...(system
          ? {}
          : {
              OR: [
                ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
                ...(campusIds.length ? [{ family: { campusId: { in: campusIds } } }] : []),
              ],
            }),
      },
    }),
    canServices
      ? prisma.serviceRequest.count({
          where: {
            status: { in: ["SUBMITTED", "UNDER_REVIEW"] },
            ...(system
              ? {}
              : {
                  OR: [
                    ...(unitIds.length ? [{ assignedUnitId: { in: unitIds } }] : []),
                    ...(campusIds.length ? [{ serviceType: { unit: { campusId: { in: campusIds } } } }] : []),
                  ],
                }),
          },
        })
      : Promise.resolve(0),
    canDeletion
      ? prisma.accountDeletionRequest.count({
          where: {
            status: "PENDING",
            ...(system ? {} : { user: { campusId: { in: campusIds.length ? campusIds : ["none"] } } }),
          },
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
    prisma.program.count({
      where: {
        status: { in: ["SCHEDULED", "ONGOING"] },
        startsAt: { gte: new Date() },
        ...(system
          ? {}
          : {
              OR: [
                ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
                ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
                ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
              ],
            }),
      },
    }),
  ]);

  const scopedUnits = unitIds.length
    ? await prisma.unit.findMany({
        where: { id: { in: unitIds } },
        include: { campus: true, _count: { select: { memberships: true, applications: true } } },
        orderBy: { name: "asc" },
      })
    : [];
  const scopedFamilies = familyIds.length
    ? await prisma.campusFamily.findMany({
        where: { id: { in: familyIds } },
        include: { campus: true, identity: true, _count: { select: { memberships: true, applications: true } } },
        orderBy: { identity: { level: "asc" } },
      })
    : [];

  const systemStats = system
    ? await Promise.all([
        prisma.user.count({ where: { status: "ACTIVE" } }),
        prisma.roleAssignment.count({ where: { effectiveUntil: null } }),
        prisma.adminAlert.count({ where: { acknowledgedAt: null } }),
        prisma.emailDeliveryRecord.count({ where: { status: "FAILED" } }),
      ])
    : null;

  const overviewMetrics = [
    ...(canReviewApplications
      ? [{ label: "Membership applications", value: unitApplications + familyApplications, hint: "Waiting for your review", href: "/admin/applications" }]
      : []),
    ...(canServices
      ? [{ label: "Service requests", value: serviceRequests, hint: "Open in your scope", href: "/admin/services" }]
      : []),
    ...(canDeletion
      ? [{ label: "Deletion reviews", value: deletionRequests, hint: "Awaiting a decision", href: "/admin/account-deletion-requests" }]
      : []),
    {
      label: "Upcoming programs",
      value: upcomingPrograms,
      hint: "Published in your scope",
      href: hasPermissionAssignment(actor, ["programs:manage", "programs:approve"]) ? "/admin/programs" : undefined,
    },
  ];

  return (
    <div className="space-y-6">
      <section className="surface-card relative overflow-hidden rounded-2xl p-5 sm:p-6">
        <div className="pointer-events-none absolute -right-24 -top-28 h-64 w-64 rounded-full bg-[var(--app-brand-soft)] blur-3xl" aria-hidden />
        <div className="relative flex flex-wrap items-start justify-between gap-5">
          <div className="min-w-0">
            <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[var(--app-accent-text)]">
              {session.isSuperAdmin ? "System administration" : "Administrative workspace"}
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-[var(--app-text)] sm:text-3xl">Administration overview</h1>
            <p className="mt-2 max-w-3xl text-sm leading-6 text-[var(--app-text-muted)]">
              You are working as <span className="font-semibold text-[var(--app-text-secondary)]">{session.roleLabel}</span>.
              Actions and visible records are limited to your assigned campus, unit and family scope.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              {campuses.map((campus) => (
                <span key={campus.id} className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-secondary)] ring-1 ring-inset ring-[var(--app-border)]">
                  {campus.name}
                </span>
              ))}
              {scopedUnits.length > 0 ? (
                <span className="rounded-full bg-[var(--app-brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--app-brand-text)]">
                  {scopedUnits.length} assigned {scopedUnits.length === 1 ? "unit" : "units"}
                </span>
              ) : null}
              {scopedFamilies.length > 0 ? (
                <span className="rounded-full bg-[var(--app-brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--app-brand-text)]">
                  {scopedFamilies.length} assigned {scopedFamilies.length === 1 ? "family" : "families"}
                </span>
              ) : null}
              {campuses.length === 0 && scopedUnits.length === 0 && scopedFamilies.length === 0 ? (
                <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">
                  System-wide scope
                </span>
              ) : null}
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {canReviewApplications ? (
              <Link href="/admin/applications" className="btn-primary">Review applications</Link>
            ) : null}
            <Link href="/admin/settings" className="btn-secondary">Settings</Link>
          </div>
        </div>
      </section>

      {systemStats ? (
        <section className="surface-card rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.18em] text-[var(--app-accent-text)]">System-wide</p>
              <h2 className="mt-1 text-lg font-semibold text-[var(--app-text)]">Platform health and access</h2>
            </div>
            <Link href="/admin/system" className="btn-primary">Open system workspace</Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <Stat label="Active members" value={systemStats[0]} hint="Across both campuses" />
            <Stat label="Live assignments" value={systemStats[1]} hint="Administrative roles" />
            <Stat label="Unresolved alerts" value={systemStats[2]} hint="Needs review" />
            <Stat label="Failed emails" value={systemStats[3]} hint="Delivery records" />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/admin/system/roles" className="btn-secondary">Role assignments</Link>
            <Link href="/admin/system/access" className="btn-secondary">Access review</Link>
            <Link href="/admin/system/storage" className="btn-secondary">Storage</Link>
            <Link href="/admin/system/email" className="btn-secondary">Email</Link>
            <Link href="/admin/system/alerts" className="btn-secondary">Alerts</Link>
          </div>
        </section>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {overviewMetrics.map((metric) => (
          <OverviewMetric key={metric.label} {...metric} />
        ))}
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          {campuses.length > 0 ? (
            <Card title="Your campuses" description="Restricted member records stay within their campus.">
              <div className="grid gap-3 sm:grid-cols-2">
                {campuses.map((campus) => (
                  <Link
                    key={campus.id}
                    href={`/admin/campus/${campus.key.toLowerCase()}`}
                    className="rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-4 transition hover:border-[var(--app-brand-solid)]/40 hover:bg-[var(--app-brand-soft)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[var(--app-text)]">{campus.name}</p>
                        <p className="mt-1 text-xs text-[var(--app-text-muted)]">
                          {campus._count.members} members · {campus._count.units} units · {campus._count.campusFamilies} families
                        </p>
                      </div>
                      <span className="text-[var(--app-text-subtle)]" aria-hidden>→</span>
                    </div>
                  </Link>
                ))}
              </div>
            </Card>
          ) : null}

          {campuses.length === 0 && scopedUnits.length === 0 && scopedFamilies.length === 0 ? (
            <Card title="Administrative scope"><EmptyState message="No campus, unit or family assignments are available in this workspace." /></Card>
          ) : null}

          {scopedUnits.length > 0 ? (
            <Card title="Units you administer" description="Only your assigned units are listed.">
              <ul className="divide-y divide-[var(--app-border)]">
                {scopedUnits.map((unit) => (
                  <li key={unit.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <Link href={`/admin/units/${unit.id}`} className="text-sm font-semibold text-[var(--app-link)] hover:underline">{unit.name}</Link>
                    <span className="text-xs text-[var(--app-text-muted)]">{unit.campus.key} · {unit._count.memberships} members · {unit._count.applications} applications</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {scopedFamilies.length > 0 ? (
            <Card title="Families you administer" description="Family Heads manage only their own family.">
              <ul className="divide-y divide-[var(--app-border)]">
                {scopedFamilies.map((family) => (
                  <li key={family.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <Link href={`/admin/families/${family.id}`} className="text-sm font-semibold text-[var(--app-link)] hover:underline">
                      {family.identity.name} ({family.identity.level}L)
                    </Link>
                    <span className="text-xs text-[var(--app-text-muted)]">{family.campus.key} · {family._count.memberships} members · {family._count.applications} applications</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {canAudit ? (
            <Card title="Recent administrative activity" action={<Link href="/admin/audit" className="text-sm font-semibold text-[var(--app-link)] hover:underline">Audit log</Link>}>
              {recentAudit.length === 0 ? (
                <EmptyState message="No recent activity in your scope." />
              ) : (
                <ul className="divide-y divide-[var(--app-border)]">
                  {recentAudit.map((entry) => (
                    <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                      <span className="text-[var(--app-text-secondary)]">{entry.action.replaceAll(".", " ").replaceAll("_", " ")}</span>
                      <span className="text-xs text-[var(--app-text-muted)]">{entry.actor?.name ?? "System"} · {entry.createdAt.toLocaleDateString("en-NG", { timeZone: "Africa/Lagos" })}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}
        </div>

        <aside className="space-y-5">
          <Card title="Quick actions">
            <div className="grid gap-2">
              {hasPermissionAssignment(actor, ["announcements:manage"]) ? <Link href="/admin/announcements" className="btn-secondary justify-start">Publish an announcement</Link> : null}
              {hasPermissionAssignment(actor, ["programs:manage"]) ? <Link href="/admin/programs" className="btn-secondary justify-start">Create a program</Link> : null}
              {hasPermissionAssignment(actor, ["attendance:manage"]) ? <Link href="/admin/attendance" className="btn-secondary justify-start">Open attendance</Link> : null}
              {hasPermissionAssignment(actor, ["members:read", "members:read.brothers", "members:read.sisters"]) ? <Link href="/admin/members" className="btn-secondary justify-start">Find a member</Link> : null}
            </div>
          </Card>

          <Card title="Scope reminder">
            <p className="text-sm leading-6 text-[var(--app-text-muted)]">
              Campus, unit and family access is checked for every action. A title identifies your role; it does not grant access by itself.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
