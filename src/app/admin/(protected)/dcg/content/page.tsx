import Link from "next/link";
import { OptimizedFileInput } from "@/components/media/OptimizedFileInput";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { CrudDialogTrigger } from "@/components/crud/CrudDialogTrigger";
import { FormField, FormGrid } from "@/components/crud/FormField";
import { can } from "@/lib/rbac/authorize";
import { formatDateTimeWAT } from "@/lib/datetime";
import {
  createDcgAnnouncementAction,
  deleteDcgResourceAction,
  updateDcgResourceAction,
  uploadDcgResourceAction,
} from "@/app/admin/actions";

export default async function AdminDcgContentPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; created?: string; updated?: string; uploaded?: string; deleted?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const query = await searchParams;
  const gk = await prisma.campus.findUnique({ where: { key: "GK" } });
  if (!gk) return <EmptyState message="GK campus is not configured." />;
  const allowed = can(actor, "dcg:content.manage", { campusId: gk.id }) || can(actor, "system:manage");
  if (!allowed) return <Notice tone="error">You do not have DCG content access.</Notice>;

  const [announcements, files] = await Promise.all([
    prisma.announcement.findMany({
      where: { audience: "DCG_ALL", campusId: gk.id },
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      take: 50,
    }),
    prisma.storedFile.findMany({
      where: { category: "DCG_RESOURCE", scopeCampusId: gk.id, scopeDcgGroupId: null },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="DCG content"
        title="Campus-wide DCG announcements and resources"
        description="These items are shared across every active DCG cell at GK campus. Cell-specific content stays in each cell workspace."
        actions={<Link href={`${base}/dcg`} className="btn-secondary text-xs">Back to DCG cells</Link>}
      />
      {query.error ? <Notice tone="error">That change could not be saved ({query.error}).</Notice> : null}
      {query.created ? <Notice tone="success">Announcement published.</Notice> : null}
      {query.updated ? <Notice tone="success">Change saved.</Notice> : null}
      {query.uploaded ? <Notice tone="success">Resource uploaded.</Notice> : null}
      {query.deleted ? <Notice tone="success">Resource removed.</Notice> : null}

      <div className="grid gap-5 xl:grid-cols-2">
        <Card title="Publish a DCG-wide announcement" description="Visible to every active DCG member at GK campus.">
          <form action={createDcgAnnouncementAction} className="space-y-2">
            <input name="title" required placeholder="Announcement title" className="field text-xs" />
            <textarea name="body" required rows={5} placeholder="Write the announcement" className="field text-xs" />
            <input name="expiresAt" type="datetime-local" className="field text-xs" aria-label="Expiry date and time" />
            <OptimizedFileInput name="attachments" profile="ATTACHMENT_IMAGE" multiple accept="image/jpeg,image/png,image/webp,application/pdf" className="field text-xs" aria-label="Attachments" />
            <label className="flex items-center gap-2 text-xs text-[var(--app-text-secondary)]"><input name="isPinned" type="checkbox" /> Pin this announcement</label>
            <PendingButton label="Publish announcement" pendingLabel="Publishing…" className="text-xs" />
          </form>
          <div className="mt-4 space-y-2 border-t border-[var(--app-border)] pt-4">
            {announcements.length === 0 ? <EmptyState message="No DCG-wide announcements yet." /> : announcements.map((announcement) => (
              <div key={announcement.id} className="rounded-md border border-[var(--app-border)] p-2">
                <p className="text-xs font-semibold text-[var(--app-text)]">{announcement.title}</p>
                <p className="mt-1 line-clamp-3 text-[11px] text-[var(--app-text-muted)]">{announcement.body}</p>
                <p className="mt-1 text-[10px] text-[var(--app-text-subtle)]">{announcement.isPinned ? "Pinned · " : ""}{formatDateTimeWAT(announcement.createdAt)}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card title="DCG-wide resources" description="Private files shared with every active DCG cell at GK campus.">
          <form action={uploadDcgResourceAction} className="space-y-2">
            <input name="title" placeholder="Resource title" className="field text-xs" />
            <textarea name="description" rows={2} placeholder="Description (optional)" className="field text-xs" />
            <select name="category" className="field text-xs" defaultValue="GUIDE">
              <option value="GUIDE">Guide</option>
              <option value="CURRICULUM">Curriculum</option>
              <option value="MANUAL">Manual</option>
              <option value="TEMPLATE">Template</option>
              <option value="OTHER">Other</option>
            </select>
            <OptimizedFileInput name="file" profile="ATTACHMENT_IMAGE" required accept="image/jpeg,image/png,image/webp,application/pdf" className="field text-xs" />
            <PendingButton label="Upload resource" pendingLabel="Uploading…" className="text-xs" />
          </form>
          <div className="mt-4 space-y-2 border-t border-[var(--app-border)] pt-4">
            {files.length === 0 ? <EmptyState message="No DCG-wide resources yet." /> : files.map((file) => (
              <div key={file.id} className="rounded-md border border-[var(--app-border)] p-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[var(--app-text)]">{file.description ?? file.originalName}</p>
                    <p className="text-[10px] text-[var(--app-text-muted)]">{file.dcgCategory ?? file.category} · {Math.ceil(file.sizeBytes / 1024)} KB</p>
                  </div>
                  <Link href={`/api/files/${file.id}`} className="btn-secondary text-xs">Open</Link>
                </div>
                <CrudDialogTrigger
                  className="mt-2 text-[11px] text-[var(--app-link)] hover:underline"
                  dialog={{
                    kind: "form",
                    title: "Edit resource details",
                    description: "Update how this DCG-wide resource appears.",
                    action: updateDcgResourceAction,
                    submitLabel: "Save details",
                    pendingLabel: "Saving…",
                    size: "md",
                    content: (
                      <>
                        <input type="hidden" name="fileId" value={file.id} />
                        <FormGrid cols={1}>
                          <FormField label="Title">
                            <input name="title" defaultValue={file.description ?? ""} className="field" />
                          </FormField>
                          <FormField label="Description">
                            <textarea name="description" defaultValue={file.description ?? ""} rows={3} className="field" />
                          </FormField>
                          <FormField label="Category">
                            <select name="category" defaultValue={file.category} className="field">
                              <option value="GUIDE">Guide</option>
                              <option value="CURRICULUM">Curriculum</option>
                              <option value="MANUAL">Manual</option>
                              <option value="TEMPLATE">Template</option>
                              <option value="OTHER">Other</option>
                            </select>
                          </FormField>
                        </FormGrid>
                      </>
                    ),
                  }}
                >
                  Edit details
                </CrudDialogTrigger>
                <form action={deleteDcgResourceAction} className="mt-2">
                  <input type="hidden" name="fileId" value={file.id} />
                  <PendingButton label="Remove resource" pendingLabel="Removing…" variant="secondary" className="text-xs" />
                </form>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
