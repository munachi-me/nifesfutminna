import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, Stat } from "@/components/ui";
import { can, canPurge } from "@/lib/rbac/authorize";
import { PendingButton } from "@/components/PendingButton";
import { clearNotificationsAction } from "@/app/admin/actions";
import { BULK_CLEANUP_CONFIRMATION } from "@/modules/system/bulk-cleanup.service";

export default async function NotificationHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; cleared?: string; clearError?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!can(actor, "system:manage", {})) return <Notice tone="error">Only the Super Administrator can inspect notification history.</Notice>;
  const { q, category, cleared, clearError } = await searchParams;

  const where = {
    ...(category ? { category } : {}),
    ...(q
      ? {
          OR: [
            { title: { contains: q, mode: "insensitive" as const } },
            { user: { name: { contains: q, mode: "insensitive" as const } } },
          ],
        }
      : {}),
  };
  const [notifications, unread, categories] = await Promise.all([
    prisma.notification.findMany({
      where,
      include: { user: { select: { name: true, email: true } } },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.notification.count({ where: { readAt: null } }),
    prisma.notification.findMany({ distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Communications"
        title="Notification history"
        description="In-app notifications are independent of email delivery. This view shows what the platform recorded for members; it does not expose private message bodies beyond the notification text."
      />
      {cleared ? <Notice tone="success">All in-app notifications were cleared.</Notice> : null}
      {clearError ? <Notice tone="error">Notifications could not be cleared ({clearError}).</Notice> : null}
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Records shown" value={notifications.length} hint="Latest 200 matching notifications" />
        <Stat label="Unread platform-wide" value={unread} hint="Members have not opened these notifications" />
      </div>
      {canPurge(actor) ? (
        <details className="surface-card rounded-2xl p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <span>
              <span className="text-sm font-semibold text-[var(--app-text)]">Clear notification records</span>
              <span className="mt-0.5 block text-xs leading-5 text-[var(--app-text-muted)]">
                Super Administrator only. Permanently removes every in-app notification for every member.
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-red-700 ring-1 ring-inset ring-red-200">
              Destructive
            </span>
          </summary>
          <form action={clearNotificationsAction} className="mt-4 grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="field-label">
              Reason
              <input name="reason" required placeholder="Why are notifications being cleared?" className="field" />
            </label>
            <label className="field-label">
              Type {BULK_CLEANUP_CONFIRMATION}
              <input name="confirmation" required autoComplete="off" spellCheck={false} placeholder={BULK_CLEANUP_CONFIRMATION} className="field font-mono" />
            </label>
            <PendingButton label="Clear all notifications" pendingLabel="Clearing…" variant="danger" />
          </form>
        </details>
      ) : null}
      <form action="/admin/system/notifications" className="surface-card rounded-2xl p-4">
        <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_220px_auto]">
          <label className="field-label">Search title or member<input name="q" defaultValue={q ?? ""} className="field" /></label>
          <label className="field-label">Category<select name="category" defaultValue={category ?? ""} className="field"><option value="">All categories</option>{categories.map((row) => <option key={row.category} value={row.category}>{row.category}</option>)}</select></label>
          <div className="flex items-end"><button className="btn-primary">Filter</button></div>
        </div>
      </form>
      <Card title="Notification records" description="Read timestamps are shown only to the system administrator.">
        {notifications.length === 0 ? <EmptyState message="No notifications match this filter." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
                <tr><th className="px-3 py-3">Member</th><th className="px-3 py-3">Title</th><th className="px-3 py-3">Category</th><th className="px-3 py-3">Created</th><th className="px-3 py-3">Read</th></tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {notifications.map((notification) => (
                  <tr key={notification.id}>
                    <td className="px-3 py-3 text-[var(--app-text-secondary)]">{notification.user.name}</td>
                    <td className="max-w-80 px-3 py-3"><p className="truncate font-medium text-[var(--app-text-secondary)]">{notification.title}</p><p className="truncate text-xs text-[var(--app-text-muted)]">{notification.body}</p></td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{notification.category}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{notification.createdAt.toLocaleString("en-NG", { dateStyle: "medium", timeStyle: "short" })}</td>
                    <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{notification.readAt ? notification.readAt.toLocaleDateString("en-NG") : "Unread"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
