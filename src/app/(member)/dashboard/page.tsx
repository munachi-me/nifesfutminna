import { getCurrentActor } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import { Card, EmptyState, StatusBadge } from "@/components/ui";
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
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
          <p className="mt-1 text-sm text-slate-600">
            {user.campus ? `${user.campus.name} campus` : "No campus selected"}
            {user.department ? ` · ${user.department}` : ""}
            {user.academicLevel ? ` · ${user.academicLevel} level` : ""}
          </p>
        </div>
        <StatusBadge status={user.status} />
      </div>

      {user.tags.length > 0 ? (
        <Card title="Designations">
          <div className="flex flex-wrap gap-2">
            {user.tags.map((tag) => (
              <span key={tag.id} className="rounded-full bg-[var(--nifes-blue)]/10 px-3 py-1 text-xs font-medium text-[var(--nifes-blue)]">
                {tag.unit ? tag.unit.headDesignation : tag.family ? `${tag.family.identity.name} ${tag.tag.name}` : tag.tag.name}
              </span>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-400">Designations identify your role. Administrative access is granted separately.</p>
        </Card>
      ) : null}

      {user.status === "GRADUATED" ? (
        <Card title="Graduate account">
          <p className="text-sm text-slate-600">
            Your account and historical records are preserved. Ordinary student/member-only privileges are no longer active.
          </p>
        </Card>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <Card title="My units">
          {user.unitMemberships.length === 0 ? <EmptyState message="You have not joined a unit yet." /> : (
            <ul className="list-disc pl-5 text-sm">
              {user.unitMemberships.map((membership) => (
                <li key={membership.id}>{membership.unit.name} ({membership.role.toLowerCase()})</li>
              ))}
            </ul>
          )}
          {user.unitApplications.length > 0 ? (
            <p className="mt-2 text-xs text-slate-500">Pending applications: {user.unitApplications.map((a) => a.unit.name).join(", ")}</p>
          ) : null}
        </Card>
        <Card title="My family">
          {user.familyMemberships.length === 0 ? <EmptyState message="No active family membership." /> : (
            <ul className="list-disc pl-5 text-sm">
              {user.familyMemberships.map((membership) => (
                <li key={membership.id}>
                  {membership.family.identity.name} ({membership.family.campus.key})
                </li>
              ))}
            </ul>
          )}
          {user.familyApplications.length > 0 ? (
            <p className="mt-2 text-xs text-slate-500">
              Pending: {user.familyApplications.map((a) => a.family.identity.name).join(", ")}
            </p>
          ) : null}
        </Card>
        <Card title="DCG">
          {user.dcgMemberships.length === 0 ? <EmptyState message="No DCG cell membership (GK campus only)." /> : (
            <ul className="list-disc pl-5 text-sm">
              {user.dcgMemberships.map((membership) => <li key={membership.id}>{membership.dcgGroup.name}</li>)}
            </ul>
          )}
        </Card>
        <Card title="Quick links">
          <ul className="list-disc pl-5 text-sm">
            <li><a className="text-[var(--nifes-blue)] hover:underline" href="/dashboard/programs">Programs</a></li>
            <li><a className="text-[var(--nifes-blue)] hover:underline" href="/dashboard/announcements">Announcements</a></li>
            <li><a className="text-[var(--nifes-blue)] hover:underline" href="/attendance/check-in">Check in to an event</a></li>
            <li><a className="text-[var(--nifes-blue)] hover:underline" href="/notifications">Notifications</a></li>
            <li><a className="text-[var(--nifes-blue)] hover:underline" href="/settings/security">Security settings</a></li>
          </ul>
          {hasAnyAssignment(actor) ? (
            <a href="/admin" className="mt-3 inline-block text-sm font-medium text-[var(--nifes-blue)] hover:underline">
              Open administration →
            </a>
          ) : null}
        </Card>
      </div>
    </div>
  );
}
