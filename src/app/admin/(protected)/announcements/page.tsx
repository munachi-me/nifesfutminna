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
import { CreateAnnouncementDialog } from "@/components/content/CreateAnnouncementDialog";
import { RichTextEditor } from "@/components/content/RichTextEditor";
import { formatDateTimeInput } from "@/lib/datetime";
import { CrudDialogTrigger } from "@/components/crud/CrudDialogTrigger";
import { FormField, FormGrid } from "@/components/crud/FormField";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { richTextToPlainText } from "@/lib/content/rich-text";
import { CampusTabs } from "@/components/app/CampusTabs";
import { FilterBar, FilterChips, FilterResultCount, FilterSearch, FilterSelect } from "@/components/app/FilterBar";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { attachmentSummaries } from "@/lib/content/attachments";
import { RowActionGroupLabel, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";
import { BulkActionBar } from "@/components/app/BulkActionBar";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";
import { bulkAnnouncementAction } from "@/app/admin/actions";
import { normalizeCampusKey } from "@/lib/db/campus-constants";

export default async function AdminAnnouncements({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; campus?: string; error?: string; created?: string; updated?: string; deleted?: string; attachmentFailures?: string; bulk?: string; bulkFailed?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, ["announcements:manage"])) {
    return <Notice tone="error">You do not have announcement management access.</Notice>;
  }
  const { q, status: statusFilter, campus: campusKey, error, created, updated, deleted, attachmentFailures, bulk, bulkFailed } = await searchParams;

  const system = can(actor, "announcements:manage", {});
  const canDelete = can(actor, "system:manage", {});
  const campusContext = await resolveCampusContext(actor, ["announcements:manage"], campusKey);
  const selectedCampus = campusContext.selected;
  const canPublishDcgAll =
    can(actor, "dcg:content.manage", { campusId: selectedCampus?.id }) || can(actor, "system:manage");
  const campusIds = campusIdsFor(actor, ["announcements:manage"]);
  const unitIds = unitIdsFor(actor, ["announcements:manage"]);
  const familyIds = familyIdsFor(actor, ["announcements:manage"]);
  const allowedAudiences = system
    ? ["CAMPUS", "UNIT", "FAMILY", "DCG", "DCG_ALL", "PUBLIC", "ALL_MEMBERS", "BOTH_CAMPUSES"]
    : [
        ...(campusIds.length ? ["CAMPUS", "PUBLIC"] : []),
        ...(unitIds.length ? ["UNIT"] : []),
        ...(familyIds.length ? ["FAMILY"] : []),
        ...(campusIds.length ? ["DCG"] : []),
        ...(canPublishDcgAll && campusIds.length ? ["DCG_ALL"] : []),
      ];
  const defaultAudience = allowedAudiences[0] ?? "CAMPUS";
  const [scopedAnnouncements, campuses, units, families, dcgGroups, programs] = await Promise.all([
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

  const search = (q ?? "").trim().toLowerCase();
  const status = statusFilter === "DRAFT" || statusFilter === "PUBLISHED" || statusFilter === "ARCHIVED" ? statusFilter : "";
  const announcements = scopedAnnouncements.filter((announcement) => {
    const matchesSearch =
      !search ||
      announcement.title.toLowerCase().includes(search) ||
      (announcement.body ?? "").toLowerCase().includes(search);
    const matchesStatus = !status || announcement.status === status;
    return matchesSearch && matchesStatus;
  });
  const clearHref = `${base}/announcements${selectedCampus ? `?campus=${selectedCampus.key.toLowerCase()}` : ""}`;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Operations"
        title="Announcements"
        description="Audience restrictions are enforced on the server."
        actions={
          <div className="flex flex-wrap items-center gap-3">
            <ExportLinks type="announcements" />
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{announcements.length} in scope</span>
            <CreateAnnouncementDialog
              action={createAnnouncementAction}
              allowedAudiences={allowedAudiences}
              defaultAudience={defaultAudience}
              campuses={campuses.map((campus) => ({ id: campus.id, name: campus.name }))}
              units={units.map((unit) => ({ id: unit.id, name: `${unit.name} (${unit.campus.key})` }))}
              families={families.map((family) => ({ id: family.id, name: `${family.identity.name} (${family.campus.key})` }))}
              dcgGroups={dcgGroups.map((group) => ({ id: group.id, name: group.name }))}
              programs={programs.map((program) => ({ id: program.id, name: `${program.title} · ${program.startsAt.toLocaleDateString("en-NG")}` }))}
              defaultCampusId={selectedCampus?.id}
              created={Boolean(created)}
            />
          </div>
        }
      />
      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/announcements`}
        canSwitch={campusContext.canSwitch}
      />
      <FilterBar action={`${base}/announcements`}>
        <FilterSearch defaultValue={q ?? ""} placeholder="Search title or body" label="Search announcements" />
        <FilterSelect name="status" label="Filter by status" defaultValue={status}>
          <option value="">All statuses</option>
          <option value="PUBLISHED">Published</option>
          <option value="DRAFT">Draft</option>
          <option value="ARCHIVED">Archived</option>
        </FilterSelect>
        <FilterResultCount count={announcements.length} noun="announcements" />
      </FilterBar>
      <FilterChips
        clearHref={clearHref}
        items={[
          ...(search ? [{ key: "q", label: `Search: ${q}`, href: status ? `${clearHref}&status=${status}` : clearHref }] : []),
          ...(status ? [{ key: "status", label: `Status: ${status}`, href: search ? `${clearHref}&q=${encodeURIComponent(search)}` : clearHref }] : []),
        ]}
      />
      {error ? <Notice tone="error">That announcement change could not be saved ({error}).</Notice> : null}
      {created ? <Notice tone="success">Announcement created.</Notice> : null}
      {attachmentFailures ? <Notice tone="info">{attachmentFailures} attachment(s) could not be uploaded. The announcement was saved; retry the attachment upload from the post.</Notice> : null}
      {updated ? <Notice tone="success">Announcement updated.</Notice> : null}
      {deleted ? <Notice tone="success">Announcement deleted. Attachment cleanup runs in the background.</Notice> : null}
      {bulk !== undefined ? (
        <Notice tone={Number(bulkFailed) > 0 ? "warning" : "success"}>
          {bulk} announcement{bulk === "1" ? "" : "s"} updated{Number(bulkFailed) > 0 ? `; ${bulkFailed} could not be changed because of permissions or record state.` : "."}
        </Notice>
      ) : null}

      <BulkActionBar
        formId="announcements-bulk-form"
        selectedName="announcementId"
        action={bulkAnnouncementAction}
        noun="announcements"
        returnTo={`${base}/announcements${selectedCampus ? `?campus=${selectedCampus.key.toLowerCase()}` : ""}`}
        actions={[
          { label: "Publish", value: "publish", icon: "check" },
          { label: "Archive", value: "archive", confirmTitle: "Archive selected announcements?", confirmDescription: "Selected announcements will stop appearing to their audiences. Records are retained." },
          ...(canDelete ? [{ label: "Delete", value: "delete", tone: "danger" as const, confirmTitle: "Delete selected announcements?", confirmDescription: "Selected announcements and their attachments will be queued for permanent removal." }] : []),
        ]}
      />

      <Card title="Announcements in this campus context">
        {announcements.length === 0 ? <EmptyState message="No announcements in this campus context." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-[1120px]">
              <thead>
                <tr><th className="w-8"><SelectAllCheckbox name="announcementId" label="Select all announcements on this page" /></th><th>Announcement</th><th>Audience</th><th>Scope</th><th>Status</th><th>Created</th><th>Files</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {announcements.map((announcement) => {
                  const campusKey = announcement.campus?.key ?? announcement.unit?.campus.key ?? announcement.family?.campus.key ?? announcement.dcgGroup?.campus.key ?? "Both";
                  const selectionKey = normalizeCampusKey(campusKey);
                  const target = announcement.family?.identity.name ?? announcement.unit?.name ?? announcement.dcgGroup?.name ?? "Campus-wide";
                  const deletable = canDelete || canDeleteAnnouncement(actor, {
                    audience: announcement.audience as import("@/modules/announcements/announcement.rules").AnnouncementAudience,
                    campusId: announcement.campusId,
                    unitId: announcement.unitId,
                    familyId: announcement.familyId,
                    dcgGroupId: announcement.dcgGroupId,
                    status: announcement.status as "DRAFT" | "PUBLISHED" | "ARCHIVED",
                    expiresAt: announcement.expiresAt,
                  });
                  const editDialog = {
                    kind: "form" as const,
                    title: "Edit announcement",
                    description: "Audience and scope stay unchanged here; publishing and deletion remain separately authorized.",
                    action: updateAnnouncementAction,
                    submitLabel: "Save changes",
                    pendingLabel: "Saving…",
                    size: "xl" as const,
                    content: (
                      <>
                        <input type="hidden" name="announcementId" value={announcement.id} />
                        <FormGrid>
                          <FormField label="Title" required className="sm:col-span-2">
                            <input name="title" required defaultValue={announcement.title} className="field" />
                          </FormField>
                          <div className="sm:col-span-2">
                            <RichTextEditor name="body" initialValue={announcement.body} label="Content" />
                          </div>
                          <FormField label="Expires at">
                            <input name="expiresAt" type="datetime-local" defaultValue={announcement.expiresAt ? formatDateTimeInput(announcement.expiresAt) : ""} className="field" />
                          </FormField>
                          <label className="flex items-center gap-2 self-end pb-2 text-sm text-[var(--app-text-secondary)]">
                            <input name="isPinned" type="checkbox" defaultChecked={announcement.isPinned} /> Pin announcement
                          </label>
                        </FormGrid>
                      </>
                    ),
                  };
                  return (
                    <tr key={announcement.id}>
                      <td className="w-8">
                        {selectionKey ? (
                          <input
                            type="checkbox"
                            form="announcements-bulk-form"
                            name="announcementId"
                            value={`${selectionKey}:${announcement.id}`}
                            aria-label={`Select ${announcement.title}`}
                            className="h-4 w-4"
                          />
                        ) : null}
                      </td>

                      <td className="max-w-[22rem]">
                        <span className="flex min-w-0 items-center gap-2">
                          <CrudDialogTrigger
                            dialog={editDialog}
                            className="min-w-0 truncate text-left font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]"
                            title={richTextToPlainText(announcement.body, 220)}
                          >
                            {announcement.title}
                          </CrudDialogTrigger>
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
                    <td className="app-action-cell">
                        <RowActionMenu label={`Actions for ${announcement.title}`}>
                          <RowActionGroupLabel>Manage</RowActionGroupLabel>
                          <CrudDialogTrigger dialog={editDialog} className="app-menu-item w-full justify-start" icon="pencil">
                            Edit announcement
                          </CrudDialogTrigger>
                          {announcement.status !== "PUBLISHED" ? (
                            <form action={announcementStatusAction} data-row-menu-keep-open>
                              <input type="hidden" name="announcementId" value={announcement.id} />
                              <input type="hidden" name="action" value="publish" />
                              <PendingButton label="Publish announcement" pendingLabel="Publishing…" variant="plain" className="app-menu-item app-menu-positive w-full justify-start">
                                <Icon name="check" className="h-4 w-4" /> Publish
                              </PendingButton>
                            </form>
                          ) : null}
                          {announcement.status !== "ARCHIVED" ? (
                            <form action={announcementStatusAction} data-row-menu-keep-open>
                              <input type="hidden" name="announcementId" value={announcement.id} />
                              <input type="hidden" name="action" value="archive" />
                              <ConfirmSubmit
                                label="Archive announcement"
                                pendingLabel="Archiving…"
                                confirmLabel="Archive announcement"
                                title="Archive this announcement?"
                                description={`“${announcement.title}” will stop appearing to its audience. The record remains available for audit and reporting.`}
                                className="app-menu-item app-menu-warning w-full justify-start"
                                icon="close"
                              />
                            </form>
                          ) : null}
                          {deletable ? (
                            <>
                              <RowActionSeparator />
                              <form action={deleteAnnouncementAction} data-row-menu-keep-open>
                                <input type="hidden" name="announcementId" value={announcement.id} />
                                <ConfirmSubmit
                                  label="Delete announcement"
                                  pendingLabel="Deleting…"
                                  confirmLabel="Delete permanently"
                                  title="Delete this announcement permanently?"
                                  description={`“${announcement.title}” and its ${announcement.files.length} attachment(s) will be queued for removal. This cannot be undone.`}
                                  className="app-menu-item app-menu-danger w-full justify-start"
                                  icon="trash"
                                />
                              </form>
                            </>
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
