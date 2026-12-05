import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { announcementStatusAction, createAnnouncementAction, updateAnnouncementAction } from "@/app/admin/actions";
import { listAnnouncementsForAdmin } from "@/modules/announcements/announcement.service";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";

function inputDate(date: Date | null): string {
  if (!date) return "";
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default async function AdminAnnouncements({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["announcements:manage"])) {
    return <Notice tone="error">You do not have announcement management access.</Notice>;
  }
  const { error } = await searchParams;

  const system = can(actor, "announcements:manage", {});
  const campusIds = campusIdsFor(actor, ["announcements:manage"]);
  const unitIds = unitIdsFor(actor, ["announcements:manage"]);
  const familyIds = familyIdsFor(actor, ["announcements:manage"]);
  const [announcements, campuses, units, families, dcgGroups] = await Promise.all([
    listAnnouncementsForAdmin(actor),
    prisma.campus.findMany({ where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } }, orderBy: { name: "asc" } }),
    prisma.unit.findMany({
      where: system ? { isActive: true } : { isActive: true, OR: [...(unitIds.length ? [{ id: { in: unitIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] },
      include: { campus: true },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: system ? { isActive: true } : { isActive: true, OR: [...(familyIds.length ? [{ id: { in: familyIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] },
      include: { identity: true, campus: true },
      orderBy: { identity: { level: "asc" } },
    }),
    prisma.dcgGroup.findMany({ where: system ? { isActive: true } : { isActive: true, campusId: { in: campusIds.length ? campusIds : ["none"] } }, include: { campus: true }, orderBy: { name: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Announcements"
        description="Titles and content are free text. Audience restrictions are enforced on the server, including campus, unit, family and DCG scope."
        actions={<span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{announcements.length} in scope</span>}
      />
      {error ? <Notice tone="error">That announcement change could not be saved ({error}).</Notice> : null}

      <Card title="Create announcement" description="Publish immediately or save as a draft for later review.">
        <form action={createAnnouncementAction} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="field-label sm:col-span-2">
            Title
            <input name="title" required className="field" />
          </label>
          <label className="field-label">
            Audience
            <select name="audience" required className="field">
              <option value="CAMPUS">Campus</option>
              <option value="UNIT">Unit</option>
              <option value="FAMILY">Family</option>
              <option value="DCG">DCG</option>
              <option value="PUBLIC">Public visitors</option>
              <option value="ALL_MEMBERS">All NIFES members</option>
              <option value="BOTH_CAMPUSES">Both campuses</option>
            </select>
          </label>
          <label className="field-label sm:col-span-2 xl:col-span-3">
            Content
            <textarea name="body" rows={4} required className="field" />
          </label>
          <label className="field-label">
            Campus
            <select name="campusId" className="field">
              <option value="">Not applicable</option>
              {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            Unit
            <select name="unitId" className="field">
              <option value="">Not applicable</option>
              {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.campus.key})</option>)}
            </select>
          </label>
          <label className="field-label">
            Family
            <select name="familyId" className="field">
              <option value="">Not applicable</option>
              {families.map((family) => <option key={family.id} value={family.id}>{family.identity.name} ({family.campus.key})</option>)}
            </select>
          </label>
          <label className="field-label">
            DCG group
            <select name="dcgGroupId" className="field">
              <option value="">Not applicable</option>
              {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            Expires at (optional)
            <input name="expiresAt" type="datetime-local" className="field" />
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
            <input name="isPinned" type="checkbox" /> Pin announcement
          </label>
          <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
            <input name="publish" type="checkbox" defaultChecked /> Publish immediately
          </label>
          <div className="flex items-end">
            <PendingButton label="Create announcement" pendingLabel="Creating…" className="btn-primary w-full" />
          </div>
        </form>
        <p className="mt-3 text-xs leading-5 text-[var(--app-text-muted)]">
          Cross-campus audiences (all members, both campuses, or public without a campus) require a system-level administrator.
        </p>
      </Card>

      <Card title="Announcements in your scope" description="Edit content or pin state without changing the audience. Archive instead of deleting so history remains intact.">
        {announcements.length === 0 ? <EmptyState message="No announcements in your scope." /> : (
          <ul className="space-y-3">
            {announcements.map((announcement) => (
              <li key={announcement.id} className="rounded-xl border border-[var(--app-border)] p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[var(--app-text)]">{announcement.title}</p>
                      {announcement.isPinned ? <span className="rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">Pinned</span> : null}
                      <StatusBadge status={announcement.status} />
                    </div>
                    <p className="mt-1 line-clamp-2 text-xs leading-5 text-[var(--app-text-muted)]">{announcement.body}</p>
                    <p className="mt-1 text-xs text-[var(--app-text-subtle)]">
                      {announcement.audience.toLowerCase().replaceAll("_", " ")} · {announcement.createdAt.toLocaleDateString("en-NG")}
                      {announcement.expiresAt ? ` · expires ${announcement.expiresAt.toLocaleDateString("en-NG")}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {announcement.status !== "PUBLISHED" ? (
                      <form action={announcementStatusAction}>
                        <input type="hidden" name="announcementId" value={announcement.id} />
                        <input type="hidden" name="action" value="publish" />
                        <PendingButton label="Publish" pendingLabel="Publishing…" variant="secondary" />
                      </form>
                    ) : null}
                    {announcement.status !== "ARCHIVED" ? (
                      <form action={announcementStatusAction}>
                        <input type="hidden" name="announcementId" value={announcement.id} />
                        <input type="hidden" name="action" value="archive" />
                        <ConfirmSubmit
                          label="Archive"
                          confirmLabel="Archive announcement"
                          title="Archive this announcement?"
                          description={`“${announcement.title}” will stop appearing to its audience. The record remains available for audit and reporting.`}
                          className="rounded-lg border border-[var(--app-border-strong)] px-2.5 py-1.5 text-xs font-semibold text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]"
                        />
                      </form>
                    ) : null}
                  </div>
                </div>

                <details className="mt-3 border-t border-[var(--app-border)] pt-3">
                  <summary className="cursor-pointer text-xs font-semibold text-[var(--app-link)]">Edit announcement</summary>
                  <form action={updateAnnouncementAction} className="mt-3 grid gap-3 sm:grid-cols-2">
                    <input type="hidden" name="announcementId" value={announcement.id} />
                    <label className="field-label sm:col-span-2">
                      Title
                      <input name="title" required defaultValue={announcement.title} className="field" />
                    </label>
                    <label className="field-label sm:col-span-2">
                      Content
                      <textarea name="body" rows={4} required defaultValue={announcement.body} className="field" />
                    </label>
                    <label className="field-label">
                      Expires at
                      <input name="expiresAt" type="datetime-local" defaultValue={inputDate(announcement.expiresAt)} className="field" />
                    </label>
                    <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
                      <input name="isPinned" type="checkbox" defaultChecked={announcement.isPinned} /> Pin announcement
                    </label>
                    <div className="sm:col-span-2">
                      <PendingButton label="Save changes" pendingLabel="Saving…" className="btn-primary" />
                    </div>
                  </form>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
