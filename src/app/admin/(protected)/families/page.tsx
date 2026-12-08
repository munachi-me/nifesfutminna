import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { deleteFamilyAction } from "@/app/admin/actions";
import { RowActionMenu } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { PendingButton } from "@/components/PendingButton";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";

export default async function AdminFamiliesPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; deleted?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { campus: campusKey, error, deleted } = await searchParams;
  if (!hasPermissionAssignment(actor, ["families:manage", "families:membership.decide", "families:head.assign"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have forum administration access.</p>;
  }

  const system = can(actor, "system:manage", {});
  const canDelete = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, ["families:manage", "families:membership.decide", "families:head.assign"]);
  const familyIds = familyIdsFor(actor, ["families:manage", "families:membership.decide", "families:head.assign"]);
  const campusContext = await resolveCampusContext(actor, ["families:manage", "families:membership.decide", "families:head.assign"], campusKey);
  const selectedCampus = campusContext.selected;
  const families = await prisma.campusFamily.findMany({
    where: {
      isActive: true,
      ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
      ...(system ? {} : { OR: [...(familyIds.length ? [{ id: { in: familyIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] }),
    },
    include: {
      campus: true,
      identity: true,
      headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
      _count: { select: { memberships: true, applications: true } },
    },
    orderBy: [{ campus: { sortOrder: "asc" } }, { academicLevel: "asc" }, { identity: { name: "asc" } }],
  });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="People"
        title="Forums"
        description={`${families.length} campus forum ${families.length === 1 ? "record" : "records"} in your scope. A forum keeps its identity when its level advances.`}
        actions={<ExportLinks type="families" />}
      />
      <CampusTabs campuses={campusContext.campuses} selectedKey={selectedCampus?.key} basePath={`${base}/families`} canSwitch={campusContext.canSwitch} />
      {error ? <Notice tone="error">{error === "HAS_DEPENDENCIES" ? "This forum still has programs, announcements or files. Remove those first, or deactivate it instead." : error === "FORBIDDEN" ? "Only the Super Administrator can permanently delete a forum." : `That forum could not be deleted (${error}).`}</Notice> : null}
      {deleted ? <Notice tone="success">Forum deleted.</Notice> : null}
      {families.length === 0 ? <EmptyState message="No forums in this campus context." /> : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[900px]">
              <thead><tr><th>Forum</th><th>Campus</th><th>Level</th><th>Forum Head</th><th>Members</th><th>Applications</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {families.map((family) => (
                  <tr key={family.id}>
                    <td className="font-semibold text-[var(--app-text)]">{family.identity.name}{family.identity.isPlaceholder ? <span className="ml-2 text-[10px] text-[var(--app-text-subtle)]">Name pending</span> : null}</td>
                    <td>{family.campus.key}</td>
                    <td>{family.academicLevel}L</td>
                    <td>{family.headTerms[0]?.user.name ?? "Vacant"}{family.academicLevel === "500" && family.headTerms[0] ? <span className="ml-1 text-[10px] font-semibold text-[var(--app-brand-text)]">FYB Cord</span> : null}</td>
                    <td>{family._count.memberships}</td>
                    <td>{family._count.applications}</td>
                    <td className="text-right">
                      <RowActionMenu label={`Actions for ${family.identity.name} ${family.campus.key}`}>
                        <Link href={`${base}/families/${family.id}`} role="menuitem" className="app-menu-item">
                          <Icon name="families" className="h-4 w-4 shrink-0" /> Manage forum
                        </Link>
                        {canDelete ? (
                          <form action={deleteFamilyAction} className="space-y-2 border-t border-[var(--app-border)] p-2">
                            <input type="hidden" name="familyId" value={family.id} />
                            <input name="reason" required placeholder="Deletion reason" className="field text-xs" />
                            <PendingButton label="Delete permanently" pendingLabel="Deleting…" variant="danger" className="w-full justify-start px-2 py-1.5 text-xs">
                              <Icon name="trash" className="h-4 w-4" /> Delete permanently
                            </PendingButton>
                          </form>
                        ) : null}
                      </RowActionMenu>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
