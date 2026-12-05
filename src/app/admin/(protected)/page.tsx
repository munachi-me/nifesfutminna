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

  const pendingTotal = unitApplications + familyApplications + serviceRequests + deletionRequests;

  const systemStats = system
    ? await Promise.all([
        prisma.user.count({ where: { status: "ACTIVE" } }),
        prisma.roleAssignment.count({ where: { effectiveUntil: null } }),
        prisma.adminAlert.count({ where: { acknowledgedAt: null } }),
        prisma.emailDeliveryRecord.count({ where: { status: "FAILED" } }),
      ])
    : null;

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
            {hasPermissionAssignment(actor, ["units:manage", "units:membership.decide"]) ? (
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
        <Stat label="Pending applications" value={unitApplications + familyApplications} hint="Unit and family requests" />
        <Stat label="Open service requests" value={serviceRequests} hint={canServices ? "Within your scope" : "Not in your scope"} />
        <Stat label="Deletion requests" value={deletionRequests} hint={canDeletion ? "Awaiting review" : "Restricted"} />
        <Stat label="Upcoming programs" value={upcomingPrograms} hint="Published in your scope" />
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          <Card
            title="Your campuses"
            description="Restricted member records stay within their campus."
          >
            {campuses.length === 0 ? (
              <EmptyState message="No campus administration scope is assigned to you." />
            ) : (
              <div className="grid gap-3 sm:grid-cols-2">
                {campuses.map((campus) => (
                  <Link
                    key={campus.id}
                    href={`/admin/campus/${campus.key.toLowerCase()}`}
                    className="rounded-2xl border border-slate-200 p-4 transition hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">{campus.name}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {campus._count.members} members · {campus._count.units} units · {campus._count.campusFamilies} families
                        </p>
                      </div>
                      <span className="text-slate-400" aria-hidden>→</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </Card>

          {scopedUnits.length > 0 ? (
            <Card title="Units you administer" description="Only your assigned units are listed.">
              <ul className="divide-y divide-slate-100">
                {scopedUnits.map((unit) => (
                  <li key={unit.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <Link href={`/admin/units/${unit.id}`} className="text-sm font-semibold text-[var(--app-link)] hover:underline">{unit.name}</Link>
                    <span className="text-xs text-slate-500">{unit.campus.key} · {unit._count.memberships} members · {unit._count.applications} applications</span>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}

          {scopedFamilies.length > 0 ? (
            <Card title="Families you administer" description="Family Heads manage only their own family.">
              <ul className="divide-y divide-slate-100">
                {scopedFamilies.map((family) => (
                  <li key={family.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
                    <Link href={`/admin/families/${family.id}`} className="text-sm font-semibold text-[var(--app-link)] hover:underline">
                      {family.identity.name} ({family.identity.level}L)
                    </Link>
                    <span className="text-xs text-slate-500">{family.campus.key} · {family._count.memberships} members · {family._count.applications} applications</span>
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
                <ul className="divide-y divide-slate-100">
                  {recentAudit.map((entry) => (
                    <li key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0 text-sm">
                      <span className="text-slate-700">{entry.action.replaceAll(".", " ").replaceAll("_", " ")}</span>
                      <span className="text-xs text-slate-500">{entry.actor?.name ?? "System"} · {entry.createdAt.toLocaleDateString("en-NG")}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          ) : null}
        </div>

        <aside className="space-y-5">
          <Card title="Pending work" description={pendingTotal ? "Items that need a decision." : "Nothing is waiting on you."}>
            <div className="space-y-2">
              {unitApplications + familyApplications > 0 && hasPermissionAssignment(actor, ["units:membership.decide", "families:membership.decide"]) ? (
                <Link href="/admin/applications" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                  Membership applications <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">{unitApplications + familyApplications}</span>
                </Link>
              ) : null}
              {serviceRequests > 0 ? (
                <Link href="/admin/services" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                  Service requests <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">{serviceRequests}</span>
                </Link>
              ) : null}
              {deletionRequests > 0 ? (
                <Link href="/admin/account-deletion-requests" className="flex items-center justify-between rounded-xl border border-slate-200 px-3 py-2.5 text-sm font-medium text-slate-700 hover:border-[var(--app-brand-solid)]/30 hover:bg-[var(--app-brand-soft)]">
                  Account deletion requests <span className="rounded-full bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-700">{deletionRequests}</span>
                </Link>
              ) : null}
              {pendingTotal === 0 ? <p className="text-sm text-slate-500">No pending items in your scope.</p> : null}
            </div>
          </Card>

          <Card title="Quick actions">
            <div className="grid gap-2">
              {hasPermissionAssignment(actor, ["announcements:manage"]) ? <Link href="/admin/announcements" className="btn-secondary justify-start">Publish an announcement</Link> : null}
              {hasPermissionAssignment(actor, ["programs:manage"]) ? <Link href="/admin/programs" className="btn-secondary justify-start">Create a program</Link> : null}
              {hasPermissionAssignment(actor, ["attendance:manage"]) ? <Link href="/admin/attendance" className="btn-secondary justify-start">Open attendance</Link> : null}
              {hasPermissionAssignment(actor, ["members:read", "members:read.brothers", "members:read.sisters"]) ? <Link href="/admin/members" className="btn-secondary justify-start">Find a member</Link> : null}
            </div>
          </Card>

          <Card title="Scope reminder">
            <p className="text-sm leading-6 text-slate-600">
              Campus, unit and family access is checked for every action. A title identifies your role; it does not grant access by itself.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  );
}
