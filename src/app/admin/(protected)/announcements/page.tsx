import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { announcementStatusAction, createAnnouncementAction } from "@/app/admin/actions";
import { listAnnouncementsForAdmin } from "@/modules/announcements/announcement.service";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";

export default async function AdminAnnouncements({
  searchParams,
}: {
  searchParams: Promise<{ created?: string; updated?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["announcements:manage"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have announcement management access.</p>;
  }
  const { created, updated, error } = await searchParams;

  const system = can(actor, "announcements:manage", {});
  const campusIds = campusIdsFor(actor, ["announcements:manage"]);
  const unitIds = unitIdsFor(actor, ["announcements:manage"]);
  const familyIds = familyIdsFor(actor, ["announcements:manage"]);
  const [announcements, campuses, units, families, dcgGroups] = await Promise.all([
    listAnnouncementsForAdmin(actor),
    prisma.campus.findMany({
      where: system ? {} : { id: { in: campusIds.length ? campusIds : ["none"] } },
      orderBy: { name: "asc" },
    }),
    prisma.unit.findMany({
      where: system
        ? { isActive: true }
        : { isActive: true, OR: [
            ...(unitIds.length ? [{ id: { in: unitIds } }] : []),
            ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ] },
      include: { campus: true },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: system
        ? { isActive: true }
        : { isActive: true, OR: [
            ...(familyIds.length ? [{ id: { in: familyIds } }] : []),
            ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ] },
      include: { identity: true, campus: true },
      orderBy: { identity: { level: "asc" } },
    }),
    prisma.dcgGroup.findMany({
      where: system ? { isActive: true } : { isActive: true, campusId: { in: campusIds.length ? campusIds : ["none"] } },
      include: { campus: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Announcements</h1>
        <p className="mt-1 text-sm text-slate-600">Titles and content are free text. Audience restrictions are enforced on the server.</p>
      </div>
      {created ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Announcement created.</p> : null}
      {updated ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Announcement updated.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Action failed ({error}).</p> : null}

      <Card title="Create announcement">
        <form action={createAnnouncementAction} className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm sm:col-span-2">
            Title
            <input name="title" required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm sm:col-span-2">
            Content
            <textarea name="body" rows={4} required className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm">
            Audience
            <select name="audience" required className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="CAMPUS">Campus</option>
              <option value="UNIT">Unit</option>
              <option value="FAMILY">Family</option>
              <option value="DCG">DCG</option>
              <option value="PUBLIC">Public visitors</option>
              <option value="ALL_MEMBERS">All NIFES members</option>
              <option value="BOTH_CAMPUSES">Both campuses</option>
            </select>
          </label>
          <label className="block text-sm">
            Expires at (optional)
            <input name="expiresAt" type="datetime-local" className="mt-1 w-full rounded-md border border-slate-300 p-2" />
          </label>
          <label className="block text-sm">
            Campus
            <select name="campusId" className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="">Not applicable</option>
              {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
            </select>
          </label>
          <label className="block text-sm">
            Unit
            <select name="unitId" className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="">Not applicable</option>
              {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.campus.key})</option>)}
            </select>
          </label>
          <label className="block text-sm">
            Family
            <select name="familyId" className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="">Not applicable</option>
              {families.map((family) => <option key={family.id} value={family.id}>{family.identity.name} ({family.campus.key})</option>)}
            </select>
          </label>
          <label className="block text-sm">
            DCG group
            <select name="dcgGroupId" className="mt-1 w-full rounded-md border border-slate-300 p-2">
              <option value="">Not applicable</option>
              {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input name="isPinned" type="checkbox" /> Pin announcement
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input name="publish" type="checkbox" defaultChecked /> Publish immediately
          </label>
          <div className="sm:col-span-2">
            <button className="rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm text-white">Create announcement</button>
          </div>
        </form>
        <p className="mt-2 text-xs text-slate-400">
          Cross-campus audiences (all members, both campuses, public without a campus) require a system-level administrator.
        </p>
      </Card>

      <Card title="Announcements in your scope">
        {announcements.length === 0 ? <EmptyState message="No announcements in your scope." /> : (
          <ul className="space-y-2 text-sm">
            {announcements.map((announcement) => (
              <li key={announcement.id} className="rounded-md border border-slate-100 p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="font-medium">{announcement.isPinned ? "📌 " : ""}{announcement.title}</p>
                    <p className="text-xs text-slate-500">
                      {announcement.audience.toLowerCase().replaceAll("_", " ")} · {announcement.status.toLowerCase()} ·{" "}
                      {announcement.createdAt.toISOString().slice(0, 10)}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    {announcement.status !== "PUBLISHED" ? (
                      <form action={announcementStatusAction}>
                        <input type="hidden" name="announcementId" value={announcement.id} />
                        <input type="hidden" name="action" value="publish" />
                        <button className="text-xs text-green-700 hover:underline">Publish</button>
                      </form>
                    ) : null}
                    {announcement.status !== "ARCHIVED" ? (
                      <form action={announcementStatusAction}>
                        <input type="hidden" name="announcementId" value={announcement.id} />
                        <input type="hidden" name="action" value="archive" />
                        <button className="text-xs text-slate-500 hover:underline">Archive</button>
                      </form>
                    ) : null}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
