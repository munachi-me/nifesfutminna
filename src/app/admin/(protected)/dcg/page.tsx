import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can } from "@/lib/rbac/authorize";
import { createDcgGroupAction, deleteDcgGroupAction, updateDcgGroupAction } from "@/app/admin/actions";

export default async function AdminDcg({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const { error, deleted } = await searchParams;
  const gk = await prisma.campus.findUnique({ where: { key: "GK" } });
  if (!gk) return <EmptyState message="GK campus is not configured." />;
  const allowed = can(actor, "dcg:manage", { campusId: gk.id }) || can(actor, "system:manage");
  const canDelete = can(actor, "system:manage", {});
  if (!allowed) return <Notice tone="error">You do not have DCG management access.</Notice>;

  const groups = await prisma.dcgGroup.findMany({
    where: { campusId: gk.id },
    include: { _count: { select: { memberships: true } } },
    orderBy: { name: "asc" },
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization"
        title="DCG administration"
        description="DCG is campus-based and currently operates at GK campus only. Groups can be renamed, relocated or deactivated without losing membership history."
      />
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

      <Card title="Create a DCG cell" description="Use a clear cell name and location. Existing names are updated rather than duplicated.">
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
      </Card>

      <Card title={`DCG cells (${groups.length})`} description="Only GK cells are shown because DCG currently operates at GK campus only.">
        {groups.length === 0 ? <EmptyState message="No DCG cells configured." /> : (
          <ul className="space-y-3">
            {groups.map((group) => (
              <li key={group.id} className="rounded-xl border border-[var(--app-border)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[var(--app-text)]">{group.name}</p>
                      <StatusBadge status={group.isActive ? "ACTIVE" : "ARCHIVED"} />
                    </div>
                    <p className="mt-1 text-xs text-[var(--app-text-muted)]">{group.location ?? "Location not set"} · {group._count.memberships} members</p>
                  </div>
                </div>
                <details className="mt-3 border-t border-[var(--app-border)] pt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-[var(--app-link)]">Edit cell</summary>
                  <form action={updateDcgGroupAction} className="mt-3 flex flex-wrap items-end gap-3">
                    <input type="hidden" name="groupId" value={group.id} />
                    <label className="field-label min-w-56 flex-1">
                      Name
                      <input name="name" required defaultValue={group.name} className="field" />
                    </label>
                    <label className="field-label min-w-56 flex-1">
                      Location
                      <input name="location" defaultValue={group.location ?? ""} className="field" />
                    </label>
                    <label className="flex items-center gap-2 pb-2 text-sm text-[var(--app-text-secondary)]">
                      <input name="isActive" type="checkbox" defaultChecked={group.isActive} /> Active
                    </label>
                    <PendingButton label="Save changes" pendingLabel="Saving…" className="btn-primary" />
                  </form>
                </details>
                {canDelete ? (
                  <form action={deleteDcgGroupAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-red-200 pt-3">
                    <input type="hidden" name="groupId" value={group.id} />
                    <label className="field-label min-w-48 flex-1 text-xs">
                      Deletion reason
                      <input name="reason" required className="field mt-1 text-xs" />
                    </label>
                    <ConfirmSubmit
                      label="Delete cell"
                      confirmLabel="Delete permanently"
                      title="Delete this DCG cell permanently?"
                      description={`“${group.name}” and its ${group._count.memberships} membership record(s) will be removed. This cannot be undone.`}
                      className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                    />
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
