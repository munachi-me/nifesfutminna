import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { RowActionMenu } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { can } from "@/lib/rbac/authorize";
import { createDcgGroupAction, deleteDcgGroupAction, updateDcgGroupAction } from "@/app/admin/actions";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";

export default async function AdminDcg({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; deleted?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { campus: campusKey, error, deleted } = await searchParams;
  const campusContext = await resolveCampusContext(actor, ["dcg:manage"], campusKey);
  const selectedCampus = campusContext.selected;
  const gk = campusContext.campuses.find((campus) => campus.key === "GK") ?? await prisma.campus.findUnique({ where: { key: "GK" } });
  if (!gk) return <EmptyState message="GK campus is not configured." />;
  const allowed = selectedCampus?.key === "GK" && (can(actor, "dcg:manage", { campusId: gk.id }) || can(actor, "system:manage"));
  const canDelete = can(actor, "system:manage", {});
  if (!allowed && selectedCampus?.key === "GK") return <Notice tone="error">You do not have DCG management access.</Notice>;

  const groups = allowed
    ? await prisma.dcgGroup.findMany({
        where: { campusId: gk.id },
        include: { _count: { select: { memberships: true } } },
        orderBy: { name: "asc" },
      })
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization"
        title="DCG administration"
        description="DCG is campus-based and currently operates at GK campus only. Groups can be renamed, relocated or deactivated without losing membership history."
      />
      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/dcg`}
        canSwitch={campusContext.canSwitch}
      />
      {selectedCampus?.key !== "GK" ? (
        <EmptyState message="DCG currently operates at GK campus only. Bosso DCG records are not configured." />
      ) : null}
      {error ? (
        <Notice tone="error">
          {error === "HAS_DEPENDENCIES"
            ? "This DCG cell still has programs or announcements. Remove those first, or deactivate the cell instead."
            : error === "FORBIDDEN"
              ? "Only the Super Administrator can permanently delete a DCG cell."
              : `That DCG change could not be saved (${error}).`}
        </Notice>
      ) : null}
      {deleted ? <Notice tone="success">DCG cell deleted.</Notice> : null}

      {selectedCampus?.key === "GK" ? <Card title="Create a DCG cell" description="Use a clear cell name and location. Existing names are updated rather than duplicated.">
        <form action={createDcgGroupAction} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="campusId" value={gk.id} />
          <label className="field-label min-w-56 flex-1">
            Name
            <input name="name" required className="field" />
          </label>
          <label className="field-label min-w-56 flex-1">
            Location
            <input name="location" className="field" />
          </label>
          <PendingButton label="Save cell" pendingLabel="Saving…" className="btn-primary" />
        </form>
      </Card> : null}

      {selectedCampus?.key === "GK" ? <Card title={`DCG cells (${groups.length})`} description="Only GK cells are shown because DCG currently operates at GK campus only.">
        {groups.length === 0 ? <EmptyState message="No DCG cells configured." /> : (
          <div className="overflow-x-auto">
            <table className="app-table min-w-[780px]">
              <thead><tr><th>Cell</th><th>Location</th><th>Members</th><th>Status</th><th className="text-right">Actions</th></tr></thead>
              <tbody>
                {groups.map((group) => (
                  <tr key={group.id}>
                    <td className="font-semibold text-[var(--app-text)]">{group.name}</td>
                    <td>{group.location ?? "Location not set"}</td>
                    <td>{group._count.memberships}</td>
                    <td><StatusBadge status={group.isActive ? "ACTIVE" : "ARCHIVED"} /></td>
                    <td className="text-right">
                      <RowActionMenu label={`Actions for ${group.name}`}>
                        <details>
                          <summary className="app-menu-item cursor-pointer list-none">
                            <Icon name="dcg" className="h-4 w-4 shrink-0" /> Edit cell
                          </summary>
                          <form action={updateDcgGroupAction} className="space-y-2 p-2">
                            <input type="hidden" name="groupId" value={group.id} />
                            <input name="name" required defaultValue={group.name} className="field text-xs" />
                            <input name="location" defaultValue={group.location ?? ""} placeholder="Location" className="field text-xs" />
                            <label className="flex items-center gap-2 text-xs text-[var(--app-text-secondary)]"><input name="isActive" type="checkbox" defaultChecked={group.isActive} /> Active</label>
                            <PendingButton label="Save changes" pendingLabel="Saving…" className="w-full justify-start px-2 py-1.5 text-xs">
                              <Icon name="check" className="h-4 w-4" /> Save changes
                            </PendingButton>
                          </form>
                        </details>
                        {canDelete ? (
                          <form action={deleteDcgGroupAction} className="space-y-2 border-t border-[var(--app-border)] p-2">
                            <input type="hidden" name="groupId" value={group.id} />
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
        )}
      </Card> : null}
    </div>
  );
}
