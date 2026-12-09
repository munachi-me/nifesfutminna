import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, campusIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { deleteUnitAction } from "@/app/admin/actions";
import { RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";

export default async function AdminUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; deleted?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { campus: campusKey, error, deleted } = await searchParams;
  if (!hasPermissionAssignment(actor, ["units:manage", "units:membership.decide"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have unit administration access.</p>;
  }

  const system = can(actor, "system:manage", {});
  const canDelete = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, ["units:manage", "units:membership.decide"]);
  const unitIds = unitIdsFor(actor, ["units:manage", "units:membership.decide"]);
  const campusContext = await resolveCampusContext(actor, ["units:manage", "units:membership.decide"], campusKey);
  const selectedCampus = campusContext.selected;
  const units = await prisma.unit.findMany({
    where: {
      isActive: true,
      ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
      ...(system ? {} : { OR: [...(unitIds.length ? [{ id: { in: unitIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] }),
    },
    include: {
      campus: true,
      memberships: { where: { role: "HEAD", status: "ACTIVE" }, include: { user: { select: { name: true } } } },
      _count: { select: { memberships: true, applications: true } },
    },
    orderBy: [{ campus: { sortOrder: "asc" } }, { name: "asc" }],
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="People"
        title="Units"
        description={`${units.length} campus unit ${units.length === 1 ? "record" : "records"} in your scope. Each unit has a Unit Head and a campus-specific membership.`}
        actions={<ExportLinks type="units" />}
      />
      <CampusTabs campuses={campusContext.campuses} selectedKey={selectedCampus?.key} basePath={`${base}/units`} canSwitch={campusContext.canSwitch} />
      {error ? <Notice tone="error">{error === "HAS_DEPENDENCIES" ? "This unit still has programs, announcements, service requests or files. Remove those first, or deactivate it instead." : error === "FORBIDDEN" ? "Only the Super Administrator can permanently delete a unit." : `That unit could not be deleted (${error}).`}</Notice> : null}
      {deleted ? <Notice tone="success">Unit deleted.</Notice> : null}
      {units.length === 0 ? <EmptyState message="No units in this campus context." /> : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[900px]">
              <thead><tr><th className="app-action-col"><span className="sr-only">Actions</span></th><th>Unit</th><th>Campus</th><th>Head designation</th><th>Unit Head</th><th>Members</th><th>Applications</th></tr></thead>
              <tbody>
                {units.map((unit) => (
                  <ClickableTableRow key={unit.id} href={`${base}/units/${unit.id}`}>
                    <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${unit.name} ${unit.campus.key}`}>
                        <RowActionLink href={`${base}/units/${unit.id}`} icon="units">Manage unit</RowActionLink>
                        {canDelete ? (
                          <>
                            <RowActionSeparator />
                            <form action={deleteUnitAction} data-row-menu-keep-open>
                              <input type="hidden" name="unitId" value={unit.id} />
                              <ConfirmSubmit
                                label="Delete unit permanently"
                                pendingLabel="Deleting…"
                                confirmLabel="Delete permanently"
                                title="Delete this unit permanently?"
                                description={`“${unit.name}” will be removed if it has no linked programs, announcements, service requests or files. Deactivate it instead to keep its history.`}
                                className="app-menu-item app-menu-danger w-full justify-start"
                                icon="trash"
                              />
                            </form>
                          </>
                        ) : null}
                      </RowActionMenu>
                    </td>
                    <td className="font-semibold text-[var(--app-text)]"><Link href={`${base}/units/${unit.id}`} className="hover:text-[var(--app-link)]">{unit.name}</Link>{unit.alias ? <span className="ml-2 text-[10px] text-[var(--app-text-subtle)]">{unit.alias}</span> : null}</td>
                    <td>{unit.campus.key}</td>
                    <td>{unit.headDesignation}</td>
                    <td>{unit.memberships[0]?.user.name ?? "Vacant"}</td>
                    <td>{unit._count.memberships}</td>
                    <td>{unit._count.applications}</td>
                  </ClickableTableRow>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
