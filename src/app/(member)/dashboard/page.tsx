import { getCurrentActor } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import { Card, EmptyState, StatusBadge } from "@/components/ui";
import { prisma } from "@/lib/db/client";

/** Campus-aware member dashboard. Pending users see verification status only. */
export default async function Dashboard() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    include: {
      campus: true,
      unitMemberships: { include: { unit: true } },
      familyMemberships: { include: { family: { include: { identity: true, campus: true } } } },
      dcgMemberships: { include: { dcgGroup: true } },
    },
  });
  if (!user) redirect("/login");

  const isVerified = user.status === "VERIFIED";
  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Welcome, {user.name}</h1>
        <StatusBadge status={user.status} />
      </div>
      <p className="mt-1 text-sm text-slate-600">{user.campus ? `${user.campus.name} campus` : "No campus selected"} · {user.department ?? ""} {user.academicLevel ? `· ${user.academicLevel} level` : ""}</p>

      {!isVerified ? (
        <div className="mt-6">
          <Card title="Verification pending">
            <p className="text-sm text-slate-600">
              Your account is awaiting student verification by your campus leadership. While pending you can view
              public pages, your own profile and verification status, and support routes.
            </p>
          </Card>
        </div>
      ) : (
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <Card title="My units">
            {user.unitMemberships.length === 0 ? <EmptyState message="You have not joined a unit yet." /> : (
              <ul className="list-disc pl-5 text-sm">{user.unitMemberships.map((m) => <li key={m.id}>{m.unit.name} ({m.role.toLowerCase()})</li>)}</ul>
            )}
          </Card>
          <Card title="My family">
            {user.familyMemberships.length === 0 ? <EmptyState message="You have not joined a family yet." /> : (
              <ul className="list-disc pl-5 text-sm">{user.familyMemberships.map((m) => <li key={m.id}>{m.family.identity.name} ({m.family.campus.key})</li>)}</ul>
            )}
          </Card>
          <Card title="DCG">
            {user.dcgMemberships.length === 0 ? <EmptyState message="No DCG cell membership (GK campus only)." /> : (
              <ul className="list-disc pl-5 text-sm">{user.dcgMemberships.map((m) => <li key={m.id}>{m.dcgGroup.name}</li>)}</ul>
            )}
          </Card>
          <Card title="Quick links">
            <ul className="list-disc pl-5 text-sm">
              <li><a className="text-[var(--nifes-blue)] hover:underline" href="/programs">Programs</a></li>
              <li><a className="text-[var(--nifes-blue)] hover:underline" href="/announcements">Announcements</a></li>
              <li><a className="text-[var(--nifes-blue)] hover:underline" href="/notifications">Notifications</a></li>
              <li><a className="text-[var(--nifes-blue)] hover:underline" href="/settings/security">Security settings</a></li>
            </ul>
          </Card>
        </div>
      )}
    </main>
  );
}
