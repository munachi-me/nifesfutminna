import Link from "next/link";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { EmptyState, PageHeader, StatusBadge } from "@/components/ui";
import { campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { decideFamilyApplicationAction, decideUnitApplicationAction } from "@/app/admin/actions";
import { RowActionGroupLabel, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { PendingButton } from "@/components/PendingButton";
import { CampusTabs } from "@/components/app/CampusTabs";
import { FilterResultCount } from "@/components/app/FilterBar";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { filterHref } from "@/lib/filters";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"] as const;

function DecisionMenu({ kind, applicationId, returnTo }: { kind: "unit" | "forum"; applicationId: string; returnTo: string }) {
  const action = kind === "unit" ? decideUnitApplicationAction : decideFamilyApplicationAction;
  return (
    <RowActionMenu label="Application actions">
      <RowActionGroupLabel>Decision</RowActionGroupLabel>
      <form action={action} className="space-y-2 p-1.5">
        <input type="hidden" name="applicationId" value={applicationId} />
        <input type="hidden" name="decision" value="APPROVED" />
        <input type="hidden" name="returnTo" value={returnTo} />
        <input name="reason" placeholder="Decision note (optional)" className="field text-xs" />
        <PendingButton label="Approve" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
          <Icon name="check" className="h-4 w-4" /> Approve
        </PendingButton>
      </form>
      <RowActionSeparator />
      <form action={action} className="space-y-2 p-1.5">
        <input type="hidden" name="applicationId" value={applicationId} />
        <input type="hidden" name="decision" value="REJECTED" />
        <input type="hidden" name="returnTo" value={returnTo} />
        <input name="reason" placeholder="Reason for rejection (optional)" className="field text-xs" />
        <PendingButton label="Reject" pendingLabel="Rejecting…" variant="plain" className="app-menu-item app-menu-danger w-full justify-start">
          <Icon name="close" className="h-4 w-4" /> Reject
        </PendingButton>
      </form>
    </RowActionMenu>
  );
}

export default async function AdminApplications({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; campus?: string; error?: string; decided?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { status: rawStatus, campus: campusKey, error, decided } = await searchParams;
  const status = (STATUSES as readonly string[]).includes(rawStatus ?? "") ? (rawStatus as (typeof STATUSES)[number]) : "PENDING";

  const canUnits = hasPermissionAssignment(actor, ["units:membership.decide"]);
  const canFamilies = hasPermissionAssignment(actor, ["families:membership.decide"]);
  if (!canUnits && !canFamilies) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have permission to review membership applications.</p>;
  }

  const campusIds = campusIdsFor(actor, ["units:membership.decide", "families:membership.decide"]);
  const unitIds = unitIdsFor(actor, ["units:membership.decide"]);
  const familyIds = familyIdsFor(actor, ["families:membership.decide"]);
  const campusContext = await resolveCampusContext(actor, ["units:membership.decide", "families:membership.decide"], campusKey);
  const selectedCampus = campusContext.selected;
  const returnTo = `${base}/applications?status=${status}`;

  const [unitApplications, familyApplications] = await Promise.all([
    canUnits
      ? prisma.unitMembershipApplication.findMany({
          where: {
            status,
            ...(selectedCampus ? { unit: { campusId: selectedCampus.id } } : {}),
            ...(unitIds.length || campusIds.length ? { OR: [...(unitIds.length ? [{ unitId: { in: unitIds } }] : []), ...(campusIds.length ? [{ unit: { campusId: { in: campusIds } } }] : [])] } : {}),
          },
          include: { user: { select: { id: true, name: true, academicLevel: true } }, unit: { include: { campus: true } } },
          orderBy: { createdAt: "asc" },
          take: 200,
        })
      : Promise.resolve([]),
    canFamilies
      ? prisma.familyMembershipApplication.findMany({
          where: {
            status,
            ...(selectedCampus ? { family: { campusId: selectedCampus.id } } : {}),
            ...(familyIds.length || campusIds.length ? { OR: [...(familyIds.length ? [{ familyId: { in: familyIds } }] : []), ...(campusIds.length ? [{ family: { campusId: { in: campusIds } } }] : [])] } : {}),
          },
          include: { user: { select: { id: true, name: true, academicLevel: true } }, family: { include: { identity: true, campus: true } } },
          orderBy: { createdAt: "asc" },
          take: 200,
        })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="People"
        title="Membership applications"
        description="Campus context controls which unit and family applications are shown. Decisions are re-authorized on the server."
        actions={<FilterResultCount count={unitApplications.length + familyApplications.length} noun="applications" />}
      />
      {decided ? <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">Application decided.</p> : null}
      {error ? <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">That decision could not be saved.</p> : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/applications`}
        params={{ status }}
        canSwitch={campusContext.canSwitch}
      />

      <div className="flex flex-wrap items-center gap-2">
        <div className="app-campus-tabs" role="tablist" aria-label="Application status">
          {STATUSES.map((item) => (
            <Link
              key={item}
              role="tab"
              aria-selected={status === item}
              href={filterHref(`${base}/applications`, { status: item, campus: selectedCampus?.key.toLowerCase() })}
              className={`app-campus-tab ${status === item ? "app-campus-tab--active" : ""} capitalize`}
            >
              {item.toLowerCase()}
            </Link>
          ))}
        </div>
      </div>

      {canUnits ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--app-text)]">Unit applications ({unitApplications.length})</h2>
          {unitApplications.length === 0 ? <EmptyState message={`No ${status.toLowerCase()} unit applications in this campus context.`} /> : (
            <div className="app-panel overflow-hidden">
              <div className="app-table-wrap">
                <table className="app-table min-w-[880px]">
                  <thead><tr><th className="app-action-col"><span className="sr-only">Actions</span></th><th>Applicant</th><th>Unit</th><th>Campus</th><th>Level</th><th>Applied</th><th>Status</th></tr></thead>
                  <tbody>
                    {unitApplications.map((application) => (
                      <ClickableTableRow key={application.id} href={`${base}/members/${application.user.id}`}>
                        <td className="app-action-cell">{status === "PENDING" ? <DecisionMenu kind="unit" applicationId={application.id} returnTo={returnTo} /> : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}</td>
                        <td className="font-semibold text-[var(--app-text)]"><Link href={`${base}/members/${application.user.id}`} className="hover:text-[var(--app-link)]">{application.user.name}</Link></td>
                        <td><Link href={`${base}/units/${application.unitId}`} className="hover:text-[var(--app-link)]">{application.unit.name}</Link></td>
                        <td>{application.unit.campus.key}</td>
                        <td>{application.user.academicLevel ? `${application.user.academicLevel}L` : "—"}</td>
                        <td className="text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                        <td><StatusBadge status={application.status} /></td>
                      </ClickableTableRow>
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
          <h2 className="text-sm font-semibold text-[var(--app-text)]">Family applications ({familyApplications.length})</h2>
          {familyApplications.length === 0 ? <EmptyState message={`No ${status.toLowerCase()} family applications in this campus context.`} /> : (
            <div className="app-panel overflow-hidden">
              <div className="app-table-wrap">
                <table className="app-table min-w-[880px]">
                  <thead><tr><th className="app-action-col"><span className="sr-only">Actions</span></th><th>Applicant</th><th>Family</th><th>Campus</th><th>Level</th><th>Applied</th><th>Status</th></tr></thead>
                  <tbody>
                    {familyApplications.map((application) => (
                      <ClickableTableRow key={application.id} href={`${base}/members/${application.user.id}`}>
                        <td className="app-action-cell">{status === "PENDING" ? <DecisionMenu kind="forum" applicationId={application.id} returnTo={returnTo} /> : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}</td>
                        <td className="font-semibold text-[var(--app-text)]"><Link href={`${base}/members/${application.user.id}`} className="hover:text-[var(--app-link)]">{application.user.name}</Link></td>
                        <td><Link href={`${base}/families/${application.familyId}`} className="hover:text-[var(--app-link)]">{application.family.identity.name}</Link> <span className="text-[var(--app-text-muted)]">({application.family.academicLevel}L)</span></td>
                        <td>{application.family.campus.key}</td>
                        <td>{application.user.academicLevel ? `${application.user.academicLevel}L` : "—"}</td>
                        <td className="text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                        <td><StatusBadge status={application.status} /></td>
                      </ClickableTableRow>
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
