import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, EmptyState, PageHeader, Stat, StatusBadge } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { hasAnyAssignment } from "@/lib/rbac/authorize";

export default async function Dashboard() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      campus: true,
      unitMemberships: { where: { status: "ACTIVE" }, include: { unit: true } },
      familyMemberships: { where: { status: "ACTIVE" }, include: { family: { include: { identity: true, campus: true } } } },
      dcgMemberships: { include: { dcgGroup: true } },
      tags: { include: { tag: true, unit: true, family: { include: { identity: true } } } },
      familyApplications: { where: { status: "PENDING" }, include: { family: { include: { identity: true } } } },
      unitApplications: { where: { status: "PENDING" }, include: { unit: true } },
    },
  });
  if (!user) redirect("/login");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Member dashboard"
        title={`Welcome, ${user.name}`}
        description={[
          user.campus?.name ?? "No campus selected",
          user.department,
          user.academicLevel ? `${user.academicLevel} level` : null,
        ].filter(Boolean).join(" · ")}
        actions={<StatusBadge status={user.status} />}
      />

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Units" value={user.unitMemberships.length} hint={user.unitApplications.length ? `${user.unitApplications.length} pending` : "Active memberships"} />
        <Stat label="Family" value={user.familyMemberships[0]?.family.identity.name ?? "None"} hint={user.familyApplications.length ? `${user.familyApplications.length} pending` : user.familyMemberships[0]?.family.campus.key} />
        <Stat label="DCG" value={user.dcgMemberships[0]?.dcgGroup.name ?? "None"} hint="GK campus only" />
        <Stat label="Designations" value={user.tags.length} hint="Identification only" />
      </div>

      {user.tags.length > 0 ? (
        <Card title="Designations">
          <div className="flex flex-wrap gap-2">
            {user.tags.map((tag) => (
              <span key={tag.id} className="rounded-full bg-brand-soft px-3 py-1 text-xs font-semibold text-brand">
                {tag.unit ? tag.unit.headDesignation : tag.family ? `${tag.family.identity.name} ${tag.tag.name}` : tag.tag.name}
              </span>
            ))}
          </div>
          <p className="mt-3 text-xs text-slate-500">Designations identify your role. Administrative access is granted separately.</p>
        </Card>
      ) : null}

      {user.status === "GRADUATED" ? (
        <Card title="Graduate account">
          <p className="text-sm leading-6 text-slate-600">
            Your account and historical records are preserved. Ordinary student/member-only privileges are no longer active.
          </p>
        </Card>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="My units">
          {user.unitMemberships.length === 0 ? <EmptyState message="You have not joined a unit yet." /> : (
            <ul className="space-y-2 text-sm">
              {user.unitMemberships.map((membership) => (
                <li key={membership.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
                  <span className="font-medium text-slate-800">{membership.unit.name}</span>
                  <span className="text-xs capitalize text-slate-500">{membership.role.toLowerCase()}</span>
                </li>
              ))}
            </ul>
          )}
          {user.unitApplications.length > 0 ? (
            <p className="mt-3 text-xs text-slate-500">Pending applications: {user.unitApplications.map((a) => a.unit.name).join(", ")}</p>
          ) : null}
        </Card>

        <Card title="My family">
          {user.familyMemberships.length === 0 ? <EmptyState message="No active family membership." /> : (
            <ul className="space-y-2 text-sm">
              {user.familyMemberships.map((membership) => (
                <li key={membership.id} className="flex items-center justify-between gap-3 rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2">
                  <span className="font-medium text-slate-800">{membership.family.identity.name}</span>
                  <span className="text-xs text-slate-500">{membership.family.campus.key} campus</span>
                </li>
              ))}
            </ul>
          )}
          {user.familyApplications.length > 0 ? (
            <p className="mt-3 text-xs text-slate-500">Pending: {user.familyApplications.map((a) => a.family.identity.name).join(", ")}</p>
          ) : null}
        </Card>

        <Card title="DCG">
          {user.dcgMemberships.length === 0 ? <EmptyState message="No DCG cell membership (GK campus only)." /> : (
            <ul className="space-y-2 text-sm">
              {user.dcgMemberships.map((membership) => (
                <li key={membership.id} className="rounded-xl border border-slate-100 bg-slate-50/60 px-3 py-2 font-medium text-slate-800">
                  {membership.dcgGroup.name}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title="Quick links">
          <div className="grid gap-2 sm:grid-cols-2">
            {([
              ["Programs", "/dashboard/programs"],
              ["Announcements", "/dashboard/announcements"],
              ["Check in to an event", "/attendance/check-in"],
              ["Notifications", "/notifications"],
              ["Security settings", "/settings/security"],
              ["My profile", "/profile"],
            ] as const).map(([label, href]) => (
              <Link key={href} href={href} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-slate-700 transition hover:border-brand/30 hover:bg-brand-soft/50 hover:text-brand">
                {label}
              </Link>
            ))}
          </div>
          {hasAnyAssignment(actor) ? (
            <Link href="/admin" className="mt-3 inline-flex text-sm font-semibold text-brand hover:text-brand-dark">
              Open administration →
            </Link>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
