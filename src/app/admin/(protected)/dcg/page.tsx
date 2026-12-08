import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { RowActionGroupLabel, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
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
              <thead><tr><th className="app-action-col"><span className="sr-only">Actions</span></th><th>Cell</th><th>Location</th><th>Members</th><th>Status</th></tr></thead>
              <tbody>
                {groups.map((group) => (
                  <tr key={group.id}>
                    <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${group.name}`}>
                        <RowActionGroupLabel>Manage</RowActionGroupLabel>
                        <details>
                          <summary className="app-menu-item cursor-pointer list-none">
                            <Icon name="dcg" className="h-4 w-4 shrink-0" /> Edit cell
                          </summary>
                          <form action={updateDcgGroupAction} className="space-y-2 border-t border-[var(--app-border)] p-2 pt-3">
                            <input type="hidden" name="groupId" value={group.id} />
                            <input name="name" required defaultValue={group.name} className="field text-xs" />
                            <input name="location" defaultValue={group.location ?? ""} placeholder="Location" className="field text-xs" />
                            <label className="flex items-center gap-2 text-xs text-[var(--app-text-secondary)]"><input name="isActive" type="checkbox" defaultChecked={group.isActive} /> Active</label>
                            <PendingButton label="Save changes" pendingLabel="Saving…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                              <Icon name="check" className="h-4 w-4" /> Save changes
                            </PendingButton>
                          </form>
                        </details>
                        {canDelete ? (
                          <>
                            <RowActionSeparator />
                            <form action={deleteDcgGroupAction} data-row-menu-keep-open>
                              <input type="hidden" name="groupId" value={group.id} />
                              <ConfirmSubmit
                                label="Delete cell permanently"
                                pendingLabel="Deleting…"
                                confirmLabel="Delete permanently"
                                title="Delete this DCG cell permanently?"
                                description={`“${group.name}” will be removed if it has no linked members, programs, announcements or files. Archive it instead to keep its history.`}
                                className="app-menu-item app-menu-danger w-full justify-start"
                                icon="trash"
                              />
                            </form>
                          </>
                        ) : null}
                      </RowActionMenu>
                    </td>
                    <td className="font-semibold text-[var(--app-text)]">{group.name}</td>
                    <td>{group.location ?? "Location not set"}</td>
                    <td>{group._count.memberships}</td>
                    <td><StatusBadge status={group.isActive ? "ACTIVE" : "ARCHIVED"} /></td>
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
