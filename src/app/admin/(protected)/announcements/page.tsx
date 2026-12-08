import { formatDateTimeInput } from "@/lib/datetime";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { AttachmentGallery } from "@/components/content/AttachmentGallery";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { announcementStatusAction, createAnnouncementAction, deleteAnnouncementAction, updateAnnouncementAction } from "@/app/admin/actions";
import { listAnnouncementsForAdmin } from "@/modules/announcements/announcement.service";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { canDeleteAnnouncement } from "@/modules/announcements/announcement.rules";
import { AnnouncementComposer } from "@/components/content/AnnouncementComposer";
import { RichTextEditor } from "@/components/content/RichTextEditor";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { richTextToPlainText } from "@/lib/content/rich-text";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { attachmentSummaries } from "@/lib/content/attachments";
import { RowActionMenu } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";

function inputDate(date: Date | null): string {
  return formatDateTimeInput(date);
}

export default async function AdminAnnouncements({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; error?: string; created?: string; updated?: string; deleted?: string; attachmentFailures?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["announcements:manage"])) {
    return <Notice tone="error">You do not have announcement management access.</Notice>;
  }
  const { campus: campusKey, error, created, updated, deleted, attachmentFailures } = await searchParams;

  const system = can(actor, "announcements:manage", {});
  const canDelete = can(actor, "system:manage", {});
  const campusContext = await resolveCampusContext(actor, ["announcements:manage"], campusKey);
  const selectedCampus = campusContext.selected;
  const campusIds = campusIdsFor(actor, ["announcements:manage"]);
  const unitIds = unitIdsFor(actor, ["announcements:manage"]);
  const familyIds = familyIdsFor(actor, ["announcements:manage"]);
  const allowedAudiences = system
    ? ["CAMPUS", "UNIT", "FAMILY", "DCG", "PUBLIC", "ALL_MEMBERS", "BOTH_CAMPUSES"]
    : [
        ...(campusIds.length ? ["CAMPUS", "PUBLIC"] : []),
        ...(unitIds.length ? ["UNIT"] : []),
        ...(familyIds.length ? ["FAMILY"] : []),
        ...(campusIds.length ? ["DCG"] : []),
      ];
  const defaultAudience = allowedAudiences[0] ?? "CAMPUS";
  const [announcements, campuses, units, families, dcgGroups, programs] = await Promise.all([
    listAnnouncementsForAdmin(actor, { campusId: selectedCampus?.id }),
    prisma.campus.findMany({ where: selectedCampus ? { id: selectedCampus.id } : { id: { in: campusIds.length ? campusIds : ["none"] } }, orderBy: { sortOrder: "asc" } }),
    prisma.unit.findMany({
      where: {
        isActive: true,
        ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
        ...(system ? {} : { OR: [...(unitIds.length ? [{ id: { in: unitIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] }),
      },
      include: { campus: true },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: {
        isActive: true,
        ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
        ...(system ? {} : { OR: [...(familyIds.length ? [{ id: { in: familyIds } }] : []), ...(campusIds.length ? [{ campusId: { in: campusIds } }] : [])] }),
      },
      include: { identity: true, campus: true },
      orderBy: { academicLevel: "asc" },
    }),
    prisma.dcgGroup.findMany({ where: { isActive: true, ...(selectedCampus ? { campusId: selectedCampus.id } : {}), ...(system ? {} : { campusId: { in: campusIds.length ? campusIds : ["none"] } }) }, include: { campus: true }, orderBy: { name: "asc" } }),
    prisma.program.findMany({
      where: {
        announcement: null,
        ...(system
          ? {}
          : {
              OR: [
                ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
                ...(unitIds.length ? [{ unitId: { in: unitIds } }] : []),
                ...(familyIds.length ? [{ familyId: { in: familyIds } }] : []),
              ],
            }),
      },
      select: { id: true, title: true, startsAt: true },
      orderBy: { startsAt: "desc" },
      take: 100,
    }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Announcements"
        description="Titles and content are free text. Audience restrictions are enforced on the server, including campus, unit, family and DCG scope."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <ExportLinks type="announcements" />
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{announcements.length} in scope</span>
          </div>
        }
      />
      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/announcements`}
        canSwitch={campusContext.canSwitch}
      />
      {error ? <Notice tone="error">That announcement change could not be saved ({error}).</Notice> : null}
      {created ? <Notice tone="success">Announcement created.</Notice> : null}
      {attachmentFailures ? <Notice tone="info">{attachmentFailures} attachment(s) could not be uploaded. The announcement was saved; retry the attachment upload from the post.</Notice> : null}
      {updated ? <Notice tone="success">Announcement updated.</Notice> : null}
      {deleted ? <Notice tone="success">Announcement deleted. Attachment cleanup runs in the background.</Notice> : null}

      <AnnouncementComposer
        action={createAnnouncementAction}
        allowedAudiences={allowedAudiences}
        defaultAudience={defaultAudience}
        campuses={campuses.map((campus) => ({ id: campus.id, name: campus.name }))}
        units={units.map((unit) => ({ id: unit.id, name: `${unit.name} (${unit.campus.key})` }))}
        families={families.map((family) => ({ id: family.id, name: `${family.identity.name} (${family.campus.key})` }))}
        dcgGroups={dcgGroups.map((group) => ({ id: group.id, name: group.name }))}
        programs={programs.map((program) => ({ id: program.id, name: `${program.title} · ${program.startsAt.toLocaleDateString("en-NG")}` }))}
        defaultCampusId={selectedCampus?.id}
      />

      <Card title="Announcements in this campus context" description="One compact row per announcement. Open the row actions to edit, publish, archive or delete.">
        {announcements.length === 0 ? <EmptyState message="No announcements in this campus context." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[1120px]">
              <thead>
                <tr><th>Announcement</th><th>Audience</th><th>Scope</th><th>Status</th><th>Created</th><th>Files</th><th className="text-right">Actions</th></tr>
              </thead>
              <tbody>
                {announcements.map((announcement) => {
                  const campusKey = announcement.campus?.key ?? announcement.unit?.campus.key ?? announcement.family?.campus.key ?? announcement.dcgGroup?.campus.key ?? "Both";
                  const target = announcement.unit?.name ?? announcement.family?.identity.name ?? announcement.dcgGroup?.name ?? "Campus-wide";
                  const deletable = canDelete || canDeleteAnnouncement(actor, {
                    audience: announcement.audience as import("@/modules/announcements/announcement.rules").AnnouncementAudience,
                    campusId: announcement.campusId,
                    unitId: announcement.unitId,
                    familyId: announcement.familyId,
                    dcgGroupId: announcement.dcgGroupId,
                    status: announcement.status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                    expiresAt: announcement.expiresAt,
                  });
                  return (
                    <tr key={announcement.id}>
                      <td className="max-w-[22rem]">
                        <span className="flex min-w-0 items-center gap-2">
                          <span className="truncate font-semibold text-[var(--app-text)]" title={richTextToPlainText(announcement.body, 220)}>{announcement.title}</span>
                          {announcement.isPinned ? <span className="shrink-0 rounded-full bg-[var(--app-brand-soft)] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-[var(--app-brand-text)]">Pinned</span> : null}
                        </span>
                      </td>
                      <td className="whitespace-nowrap">{announcement.audience.toLowerCase().replaceAll("_", " ")}</td>
                      <td className="max-w-[15rem]">
                        <span className="block truncate" title={`${campusKey} · ${target}`}>{campusKey} · {target}</span>
                      </td>
                      <td><StatusBadge status={announcement.status} /></td>
                      <td className="whitespace-nowrap text-[var(--app-text-muted)]">
                        {announcement.createdAt.toLocaleDateString("en-NG")}
                        {announcement.expiresAt ? <span className="text-[var(--app-text-subtle)]"> · exp {announcement.expiresAt.toLocaleDateString("en-NG")}</span> : null}
                      </td>
                      <td>
                        {announcement.files.length ? (
                          <div className="max-w-[8rem]">
                            <AttachmentGallery files={attachmentSummaries(announcement.files)} variant="compact" tone="app" />
                          </div>
                        ) : <span className="text-[var(--app-text-subtle)]">—</span>}
                      </td>
                      <td className="text-right">
                        <RowActionMenu label={`Actions for ${announcement.title}`} menuWidth={460}>
                          <details>
                            <summary className="app-menu-item cursor-pointer list-none">
                              <Icon name="pencil" className="h-4 w-4 shrink-0" /> Edit announcement
                            </summary>
                            <form action={updateAnnouncementAction} className="grid gap-2 border-t border-[var(--app-border)] p-2 pt-3 sm:grid-cols-2">
                              <input type="hidden" name="announcementId" value={announcement.id} />
                              <label className="field-label sm:col-span-2">Title<input name="title" required defaultValue={announcement.title} className="field text-xs" /></label>
                              <div className="sm:col-span-2"><RichTextEditor name="body" initialValue={announcement.body} label="Content" /></div>
                              <label className="field-label">Expires at<input name="expiresAt" type="datetime-local" defaultValue={inputDate(announcement.expiresAt)} className="field text-xs" /></label>
                              <label className="flex items-center gap-2 self-end pb-1 text-xs text-[var(--app-text-secondary)]"><input name="isPinned" type="checkbox" defaultChecked={announcement.isPinned} /> Pin announcement</label>
                              <div className="sm:col-span-2"><PendingButton label="Save changes" pendingLabel="Saving…" className="btn-primary w-full"><Icon name="check" className="h-4 w-4" /> Save changes</PendingButton></div>
                            </form>
                          </details>
                          {announcement.status !== "PUBLISHED" ? (
                            <form action={announcementStatusAction} className="p-1">
                              <input type="hidden" name="announcementId" value={announcement.id} />
                              <input type="hidden" name="action" value="publish" />
                              <PendingButton label="Publish announcement" pendingLabel="Publishing…" variant="secondary" className="w-full justify-start px-2 py-1.5 text-xs">
                                <Icon name="check" className="h-4 w-4" /> Publish announcement
                              </PendingButton>
                            </form>
                          ) : null}
                          {announcement.status !== "ARCHIVED" ? (
                            <form action={announcementStatusAction} data-row-menu-keep-open className="p-1">
                              <input type="hidden" name="announcementId" value={announcement.id} />
                              <input type="hidden" name="action" value="archive" />
                              <ConfirmSubmit
                                label="Archive announcement"
                                pendingLabel="Archiving…"
                                confirmLabel="Archive announcement"
                                title="Archive this announcement?"
                                description={`“${announcement.title}” will stop appearing to its audience. The record remains available for audit and reporting.`}
                                className="app-menu-item w-full justify-start px-2 py-1.5 text-left text-xs font-semibold"
                                icon="close"
                              />
                            </form>
                          ) : null}
                          {deletable ? (
                            <form action={deleteAnnouncementAction} data-row-menu-keep-open className="space-y-2 border-t border-[var(--app-border)] p-2">
                              <input type="hidden" name="announcementId" value={announcement.id} />
                              <label className="field-label text-xs">Deletion reason<input name="reason" required className="field mt-1 text-xs" /></label>
                              <ConfirmSubmit
                                label="Delete announcement"
                                pendingLabel="Deleting…"
                                confirmLabel="Delete permanently"
                                title="Delete this announcement permanently?"
                                description={`“${announcement.title}” and its ${announcement.files.length} attachment(s) will be queued for removal. This cannot be undone.`}
                                className="app-menu-item app-menu-danger w-full justify-start px-2 py-1.5 text-left text-xs font-semibold"
                                icon="trash"
                              />
                            </form>
                          ) : null}
                        </RowActionMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
