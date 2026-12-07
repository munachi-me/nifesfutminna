import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { decideFamilyApplicationAction, decideUnitApplicationAction } from "@/app/admin/actions";
import { RowActionMenu } from "@/components/RowActionMenu";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"] as const;

function DecisionMenu({ kind, applicationId }: { kind: "unit" | "forum"; applicationId: string }) {
  const action = kind === "unit" ? decideUnitApplicationAction : decideFamilyApplicationAction;
  return (
    <RowActionMenu label="Application actions">
      <form action={action} className="space-y-2 p-2">
        <input type="hidden" name="applicationId" value={applicationId} />
        <input type="hidden" name="decision" value="APPROVED" />
        <input type="hidden" name="returnTo" value="/admin/applications" />
        <input name="reason" placeholder="Decision note (optional)" className="field text-xs" />
        <button className="w-full rounded-md bg-emerald-600 px-2 py-1.5 text-xs font-semibold text-white">Approve</button>
      </form>
      <form action={action} className="space-y-2 border-t border-[var(--app-border)] p-2">
        <input type="hidden" name="applicationId" value={applicationId} />
        <input type="hidden" name="decision" value="REJECTED" />
        <input type="hidden" name="returnTo" value="/admin/applications" />
        <input name="reason" placeholder="Reason for rejection" className="field text-xs" />
        <button className="w-full rounded-md border border-red-200 px-2 py-1.5 text-xs font-semibold text-red-700">Reject</button>
      </form>
    </RowActionMenu>
  );
}

export default async function AdminApplications({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; error?: string; decided?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.isSuperAdmin ? "/super-admin" : "/admin";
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
          where: { status, ...(unitIds.length || campusIds.length ? { OR: [...(unitIds.length ? [{ unitId: { in: unitIds } }] : []), ...(campusIds.length ? [{ unit: { campusId: { in: campusIds } } }] : [])] } : {}) },
          include: { user: { select: { name: true, academicLevel: true } }, unit: { include: { campus: true } } },
          orderBy: { createdAt: "asc" },
          take: 200,
        })
      : Promise.resolve([]),
    canFamilies
      ? prisma.familyMembershipApplication.findMany({
          where: { status, ...(familyIds.length || campusIds.length ? { OR: [...(familyIds.length ? [{ familyId: { in: familyIds } }] : []), ...(campusIds.length ? [{ family: { campusId: { in: campusIds } } }] : [])] } : {}) },
          include: { user: { select: { name: true, academicLevel: true } }, family: { include: { identity: true, campus: true } } },
          orderBy: { createdAt: "asc" },
          take: 200,
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader eyebrow="People" title="Membership applications" description="Review unit and forum applications within your assigned scope." />
      {decided ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Application decided.</p> : null}
      {error ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">That decision could not be saved.</p> : null}

      <div className="flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1 rounded-lg border border-[var(--app-border)] bg-[var(--app-surface)] p-1">
          {STATUSES.map((item) => (
            <Link key={item} href={`${base}/applications?status=${item}`} className={`rounded-md px-2.5 py-1.5 text-xs font-semibold capitalize ${status === item ? "bg-[var(--app-brand-solid)] text-white" : "text-[var(--app-text-muted)] hover:bg-[var(--app-surface-muted)]"}`}>
              {item.toLowerCase()}
            </Link>
          ))}
        </div>
        <span className="text-xs text-[var(--app-text-muted)]">{unitApplications.length + familyApplications.length} records</span>
      </div>

      {canUnits ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--app-text)]">Unit applications ({unitApplications.length})</h2>
          {unitApplications.length === 0 ? <EmptyState message={`No ${status.toLowerCase()} unit applications in your scope.`} /> : (
            <div className="app-panel overflow-hidden">
              <div className="app-table-wrap">
                <table className="app-table min-w-[880px]">
                  <thead><tr><th>Applicant</th><th>Unit</th><th>Campus</th><th>Level</th><th>Applied</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                  <tbody>
                    {unitApplications.map((application) => (
                      <tr key={application.id}>
                        <td className="font-semibold text-[var(--app-text)]">{application.user.name}</td>
                        <td>{application.unit.name}</td>
                        <td>{application.unit.campus.key}</td>
                        <td>{application.user.academicLevel ? `${application.user.academicLevel}L` : "—"}</td>
                        <td className="text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                        <td><StatusBadge status={application.status} /></td>
                        <td className="text-right">{status === "PENDING" ? <DecisionMenu kind="unit" applicationId={application.id} /> : <span className="text-[11px] text-[var(--app-text-subtle)]">No action</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {canFamilies ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--app-text)]">Forum applications ({familyApplications.length})</h2>
          {familyApplications.length === 0 ? <EmptyState message={`No ${status.toLowerCase()} forum applications in your scope.`} /> : (
            <div className="app-panel overflow-hidden">
              <div className="app-table-wrap">
                <table className="app-table min-w-[880px]">
                  <thead><tr><th>Applicant</th><th>Forum</th><th>Campus</th><th>Level</th><th>Applied</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
                  <tbody>
                    {familyApplications.map((application) => (
                      <tr key={application.id}>
                        <td className="font-semibold text-[var(--app-text)]">{application.user.name}</td>
                        <td>{application.family.identity.name} <span className="text-[var(--app-text-muted)]">({application.family.academicLevel}L)</span></td>
                        <td>{application.family.campus.key}</td>
                        <td>{application.user.academicLevel ? `${application.user.academicLevel}L` : "—"}</td>
                        <td className="text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                        <td><StatusBadge status={application.status} /></td>
                        <td className="text-right">{status === "PENDING" ? <DecisionMenu kind="forum" applicationId={application.id} /> : <span className="text-[11px] text-[var(--app-text-subtle)]">No action</span>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : null}
    </div>
  );
}
