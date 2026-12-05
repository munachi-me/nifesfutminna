import Link from "next/link";
import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import {
  campusIdsFor,
  familyIdsFor,
  hasPermissionAssignment,
  unitIdsFor,
} from "@/lib/rbac/authorize";
import { decideFamilyApplicationAction, decideUnitApplicationAction } from "@/app/admin/actions";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"] as const;

export default async function AdminApplications({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; error?: string; decided?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const { status: rawStatus, error, decided } = await searchParams;
  const status = (STATUSES as readonly string[]).includes(rawStatus ?? "") ? (rawStatus as (typeof STATUSES)[number]) : "PENDING";

  const canUnits = hasPermissionAssignment(actor, ["units:membership.decide"]);
  const canFamilies = hasPermissionAssignment(actor, ["families:membership.decide"]);
  if (!canUnits && !canFamilies) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have permission to review membership applications.</p>;
  }

  const campusIds = campusIdsFor(actor, ["units:membership.decide", "families:membership.decide"]);
  const unitIds = unitIdsFor(actor, ["units:membership.decide"]);
  const familyIds = familyIdsFor(actor, ["families:membership.decide"]);

  const [unitApplications, familyApplications] = await Promise.all([
    canUnits
      ? prisma.unitMembershipApplication.findMany({
          where: {
            status,
            ...(unitIds.length || campusIds.length
              ? {
                  OR: [
                    ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
                    ...(campusIds.length ? [{ unit: { campusId: { in: campusIds } } }] : []),
                  ],
                }
              : {}),
          },
          include: { user: { select: { name: true, academicLevel: true } }, unit: { include: { campus: true } } },
          orderBy: { createdAt: "asc" },
          take: 200,
        })
      : Promise.resolve([]),
    canFamilies
      ? prisma.familyMembershipApplication.findMany({
          where: {
            status,
            ...(familyIds.length || campusIds.length
              ? {
                  OR: [
                    ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
                    ...(campusIds.length ? [{ family: { campusId: { in: campusIds } } }] : []),
                  ],
                }
              : {}),
          },
          include: { user: { select: { name: true, academicLevel: true } }, family: { include: { identity: true, campus: true } } },
          orderBy: { createdAt: "asc" },
          take: 200,
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Membership applications"
        description="Review unit and family applications within your assigned scope."
      />
      {decided ? <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">Application decided.</p> : null}
      {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">That decision could not be saved.</p> : null}

      <div className="flex flex-wrap gap-1 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] p-1">
        {STATUSES.map((item) => (
          <Link
            key={item}
            href={`/admin/applications?status=${item}`}
            className={`rounded-lg px-3 py-2 text-xs font-semibold capitalize transition ${status === item ? "bg-[var(--app-brand-solid)] text-white" : "text-slate-600 hover:bg-slate-50"}`}
          >
            {item.toLowerCase()}
          </Link>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card title={`Unit applications (${unitApplications.length})`}>
          {unitApplications.length === 0 ? (
            <EmptyState message={`No ${status.toLowerCase()} unit applications in your scope.`} />
          ) : (
            <ul className="space-y-3">
              {unitApplications.map((application) => (
                <li key={application.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{application.user.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {application.unit.name} · {application.unit.campus.key} · {application.user.academicLevel ? `${application.user.academicLevel}L` : "Level not set"}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">Submitted {application.createdAt.toLocaleDateString("en-NG")}</p>
                      {application.note ? <p className="mt-2 text-sm text-slate-600">{application.note}</p> : null}
                    </div>
                    <StatusBadge status={application.status} />
                  </div>
                  {status === "PENDING" ? (
                    <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                      <form action={decideUnitApplicationAction} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="applicationId" value={application.id} />
                        <input type="hidden" name="decision" value="APPROVED" />
                        <input type="hidden" name="returnTo" value="/admin/applications" />
                        <input name="reason" placeholder="Decision note (optional)" className="field mt-0 w-44" />
                        <button className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Approve</button>
                      </form>
                      <form action={decideUnitApplicationAction}>
                        <input type="hidden" name="applicationId" value={application.id} />
                        <input type="hidden" name="decision" value="REJECTED" />
                        <input type="hidden" name="returnTo" value="/admin/applications" />
                        <button className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600">Reject</button>
                      </form>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card title={`Family applications (${familyApplications.length})`}>
          {familyApplications.length === 0 ? (
            <EmptyState message={`No ${status.toLowerCase()} family applications in your scope.`} />
          ) : (
            <ul className="space-y-3">
              {familyApplications.map((application) => (
                <li key={application.id} className="rounded-xl border border-slate-200 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">{application.user.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {application.family.identity.name} · {application.family.identity.level}L · {application.family.campus.key}
                      </p>
                      <p className="mt-1 text-xs text-slate-400">Submitted {application.createdAt.toLocaleDateString("en-NG")}</p>
                      {application.note ? <p className="mt-2 text-sm text-slate-600">{application.note}</p> : null}
                    </div>
                    <StatusBadge status={application.status} />
                  </div>
                  {status === "PENDING" ? (
                    <div className="mt-3 flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
                      <form action={decideFamilyApplicationAction} className="flex flex-wrap items-end gap-2">
                        <input type="hidden" name="applicationId" value={application.id} />
                        <input type="hidden" name="decision" value="APPROVED" />
                        <input type="hidden" name="returnTo" value="/admin/applications" />
                        <input name="reason" placeholder="Decision note (optional)" className="field mt-0 w-44" />
                        <button className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-semibold text-white">Approve</button>
                      </form>
                      <form action={decideFamilyApplicationAction}>
                        <input type="hidden" name="applicationId" value={application.id} />
                        <input type="hidden" name="decision" value="REJECTED" />
                        <input type="hidden" name="returnTo" value="/admin/applications" />
                        <button className="rounded-lg border border-red-200 px-3 py-2 text-xs font-semibold text-red-600">Reject</button>
                      </form>
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}
