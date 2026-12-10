import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { getCurrentActor } from "@/lib/auth/server";
import { prisma } from "@/lib/db/client";
import { withdrawExitRequestAction, withdrawUnitApplicationAction } from "../../actions";
import { PendingButton } from "@/components/PendingButton";
import { exitGroupLabel, listExitRequestsForMember } from "@/modules/membership-exit/exit.service";

export default async function MembershipsPage() {
  const actor = await getCurrentActor();
  if (!actor) redirect("/login");

  const [user, exitRequests] = await Promise.all([
    prisma.user.findUnique({
      where: { id: actor.id },
      include: {
        campus: true,
        unitMemberships: { include: { unit: true }, orderBy: { joinedAt: "asc" } },
        familyMemberships: { include: { family: { include: { identity: true, campus: true } } } },
        dcgMemberships: { include: { dcgGroup: true } },
        unitApplications: { include: { unit: true }, orderBy: { createdAt: "desc" } },
        familyApplications: { include: { family: { include: { identity: true } } }, orderBy: { createdAt: "desc" } },
      },
    }),
    listExitRequestsForMember(actor),
  ]);
  if (!user) redirect("/login");

  const pendingUnit = user.unitApplications.filter((application) => application.status === "PENDING");
  const pendingFamily = user.familyApplications.filter((application) => application.status === "PENDING");
  const activeDcg = user.dcgMemberships.filter((membership) => membership.status === "ACTIVE");
  const pendingExits = exitRequests.filter((request) => request.status === "PENDING");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Memberships"
        title="Your place in the fellowship"
        description="General membership is active automatically. Forum and unit memberships follow their own approval workflows."
        actions={<Link href="/units" className="btn-primary">Explore units</Link>}
      />

      <div className="grid gap-4 md:grid-cols-3">
        <Card title="General membership">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-slate-900">{user.campus?.name ?? "Campus not set"}</p>
              <p className="mt-1 text-xs text-slate-500">Automatic membership · no approval required</p>
            </div>
            <StatusBadge status={user.status} />
          </div>
        </Card>
        <Card title="Forum">
          {user.familyMemberships.length === 0 ? (
            <p className="text-sm text-slate-500">No active forum membership.</p>
          ) : (
            <ul className="space-y-2">
              {user.familyMemberships.map((membership) => (
                <li key={membership.id} className="flex items-center justify-between gap-2 text-sm">
                  <span className="font-semibold text-slate-900">{membership.family.identity.name}</span>
                  <span className="text-xs text-slate-500">{membership.family.academicLevel}L · {membership.family.campus.key}</span>
                </li>
              ))}
            </ul>
          )}
          <Link href="/families" className="mt-3 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
            Manage forum →
          </Link>
        </Card>
        <Card title="DCG">
          {activeDcg.length === 0 ? (
            <p className="text-sm text-slate-500">{user.campus?.key === "GK" ? "Not joined to a DCG cell." : "DCG is available at GK campus only."}</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {activeDcg.map((membership) => (
                <li key={membership.id} className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-slate-900">{membership.dcgGroup.name}</span>
                  <StatusBadge status={membership.status} />
                </li>
              ))}
            </ul>
          )}
          <Link href="/dcg" className="mt-3 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
            View DCG →
          </Link>
        </Card>
      </div>

      <Card title={`Pending exit requests (${pendingExits.length})`} description="You stay a member until the responsible head approves the request. You can withdraw it at any time before a decision.">
        {pendingExits.length === 0 ? (
          <EmptyState message="No pending exit requests." />
        ) : (
          <ul className="divide-y divide-slate-100">
            {pendingExits.map((request) => (
              <li key={request.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-slate-900">{exitGroupLabel(request)}</p>
                  <p className="text-xs capitalize text-slate-500">{request.membershipType.toLowerCase()} · submitted {request.createdAt.toLocaleDateString("en-NG")}</p>
                </div>
                <form action={withdrawExitRequestAction}>
                  <input type="hidden" name="requestId" value={request.id} />
                  <input type="hidden" name="returnTo" value="/dashboard/memberships" />
                  <PendingButton label="Withdraw" pendingLabel="Withdrawing…" variant="plain" className="app-link-action text-xs" />
                </form>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={`Unit memberships (${user.unitMemberships.filter((membership) => membership.status === "ACTIVE").length})`}>
          {user.unitMemberships.length === 0 ? (
            <EmptyState message="You have not joined a unit yet." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {user.unitMemberships.map((membership) => (
                <li key={membership.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{membership.unit.name}</p>
                    <p className="text-xs text-slate-500">{membership.unit.headDesignation} · joined {membership.joinedAt.toLocaleDateString("en-NG")}</p>
                  </div>
                  <StatusBadge status={membership.status} />
                </li>
              ))}
            </ul>
          )}
          <Link href="/units" className="mt-3 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
            Apply or leave a unit →
          </Link>
        </Card>

        <Card title="Pending applications">
          {pendingUnit.length + pendingFamily.length === 0 ? (
            <EmptyState message="No pending membership applications." />
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingUnit.map((application) => (
                <li key={application.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{application.unit.name}</p>
                    <p className="text-xs text-slate-500">Unit · submitted {application.createdAt.toLocaleDateString("en-NG")}</p>
                  </div>
                  <form action={withdrawUnitApplicationAction}>
                    <input type="hidden" name="applicationId" value={application.id} />
                    <PendingButton label="Withdraw" pendingLabel="Withdrawing…" variant="plain" className="app-link-action text-xs" />
                  </form>
                </li>
              ))}
              {pendingFamily.map((application) => (
                <li key={application.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                  <div>
                    <p className="text-sm font-semibold text-slate-900">{application.family.identity.name}</p>
                    <p className="text-xs text-slate-500">Forum · submitted {application.createdAt.toLocaleDateString("en-NG")}</p>
                  </div>
                  <StatusBadge status={application.status} />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <Card title="Membership history" description="Applications and exit decisions remain visible so you know where each request stands.">
        {user.unitApplications.length + user.familyApplications.length + exitRequests.length === 0 ? (
          <EmptyState message="No membership requests submitted yet." />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                <tr>
                  <th className="px-3 py-2.5">Group</th>
                  <th className="px-3 py-2.5">Type</th>
                  <th className="px-3 py-2.5">Submitted</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Decision note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {[
                  ...user.unitApplications.map((application) => ({
                    id: application.id,
                    group: application.unit.name,
                    type: "Unit",
                    date: application.createdAt,
                    status: application.status,
                    note: application.decisionReason,
                  })),
                  ...user.familyApplications.map((application) => ({
                    id: application.id,
                    group: application.family.identity.name,
                    type: "Forum",
                    date: application.createdAt,
                    status: application.status,
                    note: application.decisionReason,
                  })),
                  ...exitRequests.map((request) => ({
                    id: request.id,
                    group: exitGroupLabel(request),
                    type: `${request.membershipType.charAt(0)}${request.membershipType.slice(1).toLowerCase()} exit`,
                    date: request.createdAt,
                    status: request.status,
                    note: request.decisionReason ?? request.reason,
                  })),
                ]
                  .sort((a, b) => b.date.getTime() - a.date.getTime())
                  .map((application) => (
                    <tr key={`${application.type}-${application.id}`}>
                      <td className="px-3 py-3 font-medium text-slate-800">{application.group}</td>
                      <td className="px-3 py-3 text-slate-500">{application.type}</td>
                      <td className="px-3 py-3 text-slate-500">{application.date.toLocaleDateString("en-NG")}</td>
                      <td className="px-3 py-3"><StatusBadge status={application.status} /></td>
                      <td className="px-3 py-3 text-xs text-slate-500">{application.note ?? "—"}</td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
