import Link from "next/link";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getCampusPrisma } from "@/lib/db/client";
import { campusOwners } from "@/lib/db/campus-owner";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { decideFamilyApplicationAction, decideMembershipExitAction, decideUnitApplicationAction } from "@/app/admin/actions";
import { exitGroupLabel, listExitRequestsForAdmin } from "@/modules/membership-exit/exit.service";
import { RowActionGroupLabel, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { PendingButton } from "@/components/PendingButton";
import { CampusTabs } from "@/components/app/CampusTabs";
import { FilterResultCount } from "@/components/app/FilterBar";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { filterHref } from "@/lib/filters";
import { adminCampusSectionPath } from "@/lib/routes";
import { BulkActionBar } from "@/components/app/BulkActionBar";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";
import { bulkFamilyApplicationAction, bulkMembershipExitAction, bulkUnitApplicationAction } from "@/app/admin/actions";

const STATUSES = ["PENDING", "APPROVED", "REJECTED", "WITHDRAWN"] as const;

function DecisionMenu({ kind, applicationId, campusKey, returnTo }: { kind: "unit" | "forum"; applicationId: string; campusKey: string; returnTo: string }) {
  const action = kind === "unit" ? decideUnitApplicationAction : decideFamilyApplicationAction;
  return (
    <RowActionMenu label="Application actions">
      <RowActionGroupLabel>Decision</RowActionGroupLabel>
      <form action={action} className="space-y-2 p-1.5">
        <input type="hidden" name="applicationId" value={applicationId} />
        <input type="hidden" name="campusKey" value={campusKey} />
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
        <input type="hidden" name="campusKey" value={campusKey} />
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

function ExitDecisionMenu({ requestId, returnTo }: { requestId: string; returnTo: string }) {
  return (
    <RowActionMenu label="Exit request actions">
      <RowActionGroupLabel>Decision</RowActionGroupLabel>
      <form action={decideMembershipExitAction} className="space-y-2 p-1.5">
        <input type="hidden" name="requestId" value={requestId} />
        <input type="hidden" name="decision" value="APPROVED" />
        <input type="hidden" name="returnTo" value={returnTo} />
        <input name="reason" placeholder="Decision note (optional)" className="field text-xs" />
        <PendingButton label="Approve exit" pendingLabel="Approving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
          <Icon name="check" className="h-4 w-4" /> Approve exit
        </PendingButton>
      </form>
      <RowActionSeparator />
      <form action={decideMembershipExitAction} className="space-y-2 p-1.5">
        <input type="hidden" name="requestId" value={requestId} />
        <input type="hidden" name="decision" value="DECLINED" />
        <input type="hidden" name="returnTo" value={returnTo} />
        <input name="reason" placeholder="Reason for declining (optional)" className="field text-xs" />
        <PendingButton label="Decline" pendingLabel="Declining…" variant="plain" className="app-menu-item app-menu-danger w-full justify-start">
          <Icon name="close" className="h-4 w-4" /> Decline
        </PendingButton>
      </form>
    </RowActionMenu>
  );
}

export default async function AdminApplications({
  searchParams,
}: {
  searchParams: Promise<{ status?: string; campus?: string; error?: string; decided?: string; bulk?: string; bulkFailed?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { status: rawStatus, campus: campusKey, error, decided, bulk, bulkFailed } = await searchParams;
  const status = (STATUSES as readonly string[]).includes(rawStatus ?? "") ? (rawStatus as (typeof STATUSES)[number]) : "PENDING";

  const canUnits = hasPermissionAssignment(actor, ["units:membership.decide"]);
  const canFamilies = hasPermissionAssignment(actor, ["families:membership.decide"]);
  const canDcg = hasPermissionAssignment(actor, ["dcg:membership.decide"]);
  if (!canUnits && !canFamilies && !canDcg) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have permission to review membership applications.</p>;
  }

  const campusIds = campusIdsFor(actor, ["units:membership.decide", "families:membership.decide", "dcg:membership.decide"]);
  const unitIds = unitIdsFor(actor, ["units:membership.decide"]);
  const familyIds = familyIdsFor(actor, ["families:membership.decide"]);
  const campusContext = await resolveCampusContext(actor, ["units:membership.decide", "families:membership.decide", "dcg:membership.decide"], campusKey);
  const globalDirectory = Boolean(actor.isSuperAdmin && !campusKey && !actor.workspaceBase?.includes("/campus"));
  const selectedCampus = globalDirectory ? null : campusContext.selected;
  const owners = globalDirectory
    ? await campusOwners()
    : selectedCampus
      ? [{ key: selectedCampus.key as "GK" | "BOSSO", db: getCampusPrisma(selectedCampus.key), campusId: selectedCampus.id, campusName: selectedCampus.name }]
      : [];
  const returnTo = `${base}/applications?status=${status}${selectedCampus ? `&campus=${selectedCampus.key.toLowerCase()}` : ""}`;

  const [unitApplications, familyApplications, exitRequests] = await Promise.all([
    canUnits
      ? Promise.all(owners.map(async (owner) => {
          const rows = await owner.db.unitMembershipApplication.findMany({
            where: {
              status,
              unit: { campusId: owner.campusId },
              ...(unitIds.length || campusIds.length ? { OR: [...(unitIds.length ? [{ unitId: { in: unitIds } }] : []), ...(campusIds.length ? [{ unit: { campusId: { in: campusIds } } }] : [])] } : {}),
            },
            include: { user: { select: { id: true, name: true, academicLevel: true } }, unit: { include: { campus: true } } },
            orderBy: { createdAt: "asc" },
            take: 200,
          });
          return rows.map((row) => ({ ...row, campusKey: owner.key }));
        })).then((rows) => rows.flat())
      : Promise.resolve([]),
    canFamilies
      ? Promise.all(owners.map(async (owner) => {
          const rows = await owner.db.familyMembershipApplication.findMany({
            where: {
              status,
              family: { campusId: owner.campusId },
              ...(familyIds.length || campusIds.length ? { OR: [...(familyIds.length ? [{ familyId: { in: familyIds } }] : []), ...(campusIds.length ? [{ family: { campusId: { in: campusIds } } }] : [])] } : {}),
            },
            include: { user: { select: { id: true, name: true, academicLevel: true } }, family: { include: { identity: true, campus: true } } },
            orderBy: { createdAt: "asc" },
            take: 200,
          });
          return rows.map((row) => ({ ...row, campusKey: owner.key }));
        })).then((rows) => rows.flat())
      : Promise.resolve([]),
    listExitRequestsForAdmin(actor, { status, campusKey: selectedCampus?.key }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="People"
        title="Membership applications"
        description="Campus-scoped review queues."
        actions={<FilterResultCount count={unitApplications.length + familyApplications.length + exitRequests.length} noun="requests" />}
      />
      {decided ? <Notice tone="success">Application decided.</Notice> : null}
      {error ? <Notice tone="error">That decision could not be saved.</Notice> : null}
      {bulk !== undefined ? (
        <Notice tone={Number(bulkFailed) > 0 ? "warning" : "success"}>
          {bulk} request{bulk === "1" ? "" : "s"} decided{Number(bulkFailed) > 0 ? `; ${bulkFailed} could not be changed.` : "."}
        </Notice>
      ) : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/applications`}
        params={{ status }}
        canSwitch={campusContext.canSwitch}
        includeAll={actor.isSuperAdmin}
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

      {canFamilies ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--app-text)]">Forum applications ({familyApplications.length})</h2>
          {status === "PENDING" ? (
            <BulkActionBar
              formId="forum-applications-bulk"
              selectedName="familyApplicationId"
              action={bulkFamilyApplicationAction}
              noun="forum applications"
              returnTo={returnTo}
              actions={[
                { label: "Approve", value: "APPROVED", icon: "check" },
                { label: "Reject", value: "REJECTED", tone: "danger", confirmTitle: "Reject selected forum applications?", confirmDescription: "Applicants will be notified. General membership is unaffected." },
              ]}
            />
          ) : null}
          {familyApplications.length === 0 ? <EmptyState message={`No ${status.toLowerCase()} forum applications in this campus context.`} /> : (
            <div className="app-panel overflow-hidden">
              <div className="app-table-wrap">
                <table className="app-table min-w-[880px]">
                  <thead><tr>{status === "PENDING" ? <th className="w-8"><SelectAllCheckbox name="familyApplicationId" label="Select all forum applications" /></th> : null}<th>Applicant</th><th>Forum</th><th>Campus</th><th>Level</th><th>Applied</th><th>Status</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
                  <tbody>
                    {familyApplications.map((application) => {
                      const memberHref = adminCampusSectionPath(actor, application.campusKey, `/members/${application.user.id}`);
                      const familyHref = adminCampusSectionPath(actor, application.campusKey, `/families/${application.familyId}`);
                      return (
                      <ClickableTableRow key={`${application.campusKey}:${application.id}`} href={memberHref}>
                        {status === "PENDING" ? (
                          <td className="w-8">
                            <input type="checkbox" form="forum-applications-bulk" name="familyApplicationId" value={`${application.campusKey}:${application.id}`} aria-label={`Select ${application.user.name}`} className="h-4 w-4" />
                          </td>
                        ) : null}

                        <td className="font-semibold text-[var(--app-text)]"><Link href={memberHref} className="hover:text-[var(--app-link)]">{application.user.name}</Link></td>
                        <td><Link href={familyHref} className="hover:text-[var(--app-link)]">{application.family.identity.name}</Link> <span className="text-[var(--app-text-muted)]">({application.family.academicLevel}L)</span></td>
                        <td>{application.family.campus.key}</td>
                        <td>{application.user.academicLevel ? `${application.user.academicLevel}L` : "—"}</td>
                        <td className="text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                        <td><StatusBadge status={application.status} /></td>
                      <td className="app-action-cell">{status === "PENDING" ? <DecisionMenu kind="forum" applicationId={application.id} campusKey={application.campusKey} returnTo={returnTo} /> : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}</td>
                    </ClickableTableRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {canUnits ? (
        <section className="space-y-2">
          <h2 className="text-sm font-semibold text-[var(--app-text)]">Unit applications ({unitApplications.length})</h2>
          {status === "PENDING" ? (
            <BulkActionBar
              formId="unit-applications-bulk"
              selectedName="unitApplicationId"
              action={bulkUnitApplicationAction}
              noun="unit applications"
              returnTo={returnTo}
              actions={[
                { label: "Approve", value: "APPROVED", icon: "check" },
                { label: "Reject", value: "REJECTED", tone: "danger", confirmTitle: "Reject selected unit applications?", confirmDescription: "Applicants will be notified. General membership is unaffected." },
              ]}
            />
          ) : null}
          {unitApplications.length === 0 ? <EmptyState message={`No ${status.toLowerCase()} unit applications in this campus context.`} /> : (
            <div className="app-panel overflow-hidden">
              <div className="app-table-wrap">
                <table className="app-table min-w-[880px]">
                  <thead><tr>{status === "PENDING" ? <th className="w-8"><SelectAllCheckbox name="unitApplicationId" label="Select all unit applications" /></th> : null}<th>Applicant</th><th>Unit</th><th>Campus</th><th>Level</th><th>Applied</th><th>Status</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
                  <tbody>
                    {unitApplications.map((application) => {
                      const memberHref = adminCampusSectionPath(actor, application.campusKey, `/members/${application.user.id}`);
                      const unitHref = adminCampusSectionPath(actor, application.campusKey, `/units/${application.unitId}`);
                      return (
                      <ClickableTableRow key={`${application.campusKey}:${application.id}`} href={memberHref}>
                        {status === "PENDING" ? (
                          <td className="w-8">
                            <input type="checkbox" form="unit-applications-bulk" name="unitApplicationId" value={`${application.campusKey}:${application.id}`} aria-label={`Select ${application.user.name}`} className="h-4 w-4" />
                          </td>
                        ) : null}

                        <td className="font-semibold text-[var(--app-text)]"><Link href={memberHref} className="hover:text-[var(--app-link)]">{application.user.name}</Link></td>
                        <td><Link href={unitHref} className="hover:text-[var(--app-link)]">{application.unit.name}</Link></td>
                        <td>{application.unit.campus.key}</td>
                        <td>{application.user.academicLevel ? `${application.user.academicLevel}L` : "—"}</td>
                        <td className="text-[var(--app-text-muted)]">{application.createdAt.toLocaleDateString("en-NG")}</td>
                        <td><StatusBadge status={application.status} /></td>
                      <td className="app-action-cell">{status === "PENDING" ? <DecisionMenu kind="unit" applicationId={application.id} campusKey={application.campusKey} returnTo={returnTo} /> : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}</td>
                    </ClickableTableRow>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : null}

      <section className="space-y-2">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--app-text)]">Membership exit requests ({exitRequests.length})</h2>
        </div>
        {status === "PENDING" ? (
          <BulkActionBar
            formId="exit-requests-bulk"
            selectedName="exitRequestId"
            action={bulkMembershipExitAction}
            noun="exit requests"
            returnTo={returnTo}
            actions={[
              { label: "Approve exit", value: "APPROVED", icon: "check" },
              { label: "Decline", value: "DECLINED", tone: "danger", confirmTitle: "Decline selected exit requests?", confirmDescription: "Members stay in their groups. The decision is recorded." },
            ]}
          />
        ) : null}
        {exitRequests.length === 0 ? (
          <EmptyState message={`No ${status.toLowerCase()} exit requests in your scope.`} />
        ) : (
          <div className="app-panel overflow-hidden">
            <div className="app-table-wrap">
              <table className="app-table min-w-[980px]">
                <thead><tr>{status === "PENDING" ? <th className="w-8"><SelectAllCheckbox name="exitRequestId" label="Select all exit requests" /></th> : null}<th>Member</th><th>Type</th><th>Group</th><th>Campus</th><th>Submitted</th><th>Reason</th><th>Status</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
                <tbody>
                  {exitRequests.map(({ request }) => {
                    const groupHref = request.membershipType === "UNIT"
                      ? adminCampusSectionPath(actor, request.campus.key, `/units/${request.unitId}`)
                      : request.membershipType === "FAMILY"
                        ? adminCampusSectionPath(actor, request.campus.key, `/families/${request.familyId}`)
                        : adminCampusSectionPath(actor, request.campus.key, `/dcg/${request.dcgGroupId}`);
                    return (
                      <ClickableTableRow key={`${request.campus.key}:${request.id}`} href={adminCampusSectionPath(actor, request.campus.key, `/members/${request.userId}`)}>
                        {status === "PENDING" ? (
                          <td className="w-8">
                            <input type="checkbox" form="exit-requests-bulk" name="exitRequestId" value={`${request.campus.key}:${request.id}`} aria-label={`Select ${request.user.name}`} className="h-4 w-4" />
                          </td>
                        ) : null}

                        <td className="font-semibold text-[var(--app-text)]">
                          <Link href={adminCampusSectionPath(actor, request.campus.key, `/members/${request.userId}`)} className="hover:text-[var(--app-link)]">{request.user.name}</Link>
                          <span className="mt-0.5 block text-[10px] font-normal text-[var(--app-text-subtle)]">{request.user.academicLevel ? `${request.user.academicLevel}L` : "Level not set"}</span>
                        </td>
                        <td className="capitalize text-[var(--app-text-secondary)]">{request.membershipType.toLowerCase()}</td>
                        <td className="max-w-[16rem] truncate"><Link href={groupHref} className="hover:text-[var(--app-link)]">{exitGroupLabel(request)}</Link></td>
                        <td>{request.campus.key}</td>
                        <td className="whitespace-nowrap text-[var(--app-text-muted)]">{request.createdAt.toLocaleDateString("en-NG")}</td>
                        <td className="max-w-[16rem] truncate text-[11px] text-[var(--app-text-muted)]" title={request.reason ?? undefined}>{request.reason ?? "—"}</td>
                        <td><StatusBadge status={request.status} /></td>
                      <td className="app-action-cell">
                          {status === "PENDING" ? <ExitDecisionMenu requestId={request.id} returnTo={returnTo} /> : <span className="text-[11px] text-[var(--app-text-subtle)]">—</span>}
                        </td>
                    </ClickableTableRow>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
