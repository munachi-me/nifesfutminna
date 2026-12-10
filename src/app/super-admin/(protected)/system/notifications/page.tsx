import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { countDistinctAcross, findManyAcross } from "@/lib/db/cross-campus";
import { Card, EmptyState, Notice, PageHeader, Stat } from "@/components/ui";
import { can, canPurge } from "@/lib/rbac/authorize";
import { PendingButton } from "@/components/PendingButton";
import { clearNotificationsAction } from "@/app/admin/actions";
import { BULK_CLEANUP_CONFIRMATION } from "@/modules/system/bulk-cleanup.service";
import { FilterBar, FilterChips, FilterResultCount, FilterSearch, FilterSelect, FilterSubmit } from "@/components/app/FilterBar";
import { filterHref } from "@/lib/filters";
import { NotificationHistoryTable } from "@/components/notifications/NotificationHistoryTable";
import { formatDateTimeWAT } from "@/lib/datetime";

export default async function NotificationHistoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; context?: string; filter?: string; cleared?: string; clearError?: string }>;
}) {
  const actor = await requireSuperAdmin();
  if (!can(actor, "system:manage", {})) return <Notice tone="error">Only the Super Administrator can inspect notification history.</Notice>;
  const { q, category, context: contextParam, filter, cleared, clearError } = await searchParams;
  const context = contextParam === "member" ? "MEMBER" : "ADMIN";
  const readFilter = filter === "unread" || filter === "read" ? filter : "all";
  const contextKey = context.toLowerCase();

  const where: Prisma.NotificationWhereInput = {
    recipientContext: context,
    ...(readFilter === "unread" ? { readAt: null } : readFilter === "read" ? { readAt: { not: null } } : {}),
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
  const [notifications, unread, total, memberUnread, adminUnread, categories, openAlerts] = await Promise.all([
    findManyAcross(
      (db) => db.notification.findMany({
        where,
        include: { user: { select: { name: true, email: true } } },
        orderBy: { createdAt: "desc" },
        take: 200,
      }),
      { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 200, dedupeBy: (row) => row.id },
    ),
    countDistinctAcross((db) => db.notification.findMany({ where: { ...where, readAt: null }, select: { id: true } })),
    countDistinctAcross((db) => db.notification.findMany({ where, select: { id: true } })),
    countDistinctAcross((db) => db.notification.findMany({ where: { recipientContext: "MEMBER", readAt: null }, select: { id: true } })),
    countDistinctAcross((db) => db.notification.findMany({ where: { recipientContext: "ADMIN", readAt: null }, select: { id: true } })),
    findManyAcross(
      (db) => db.notification.findMany({ distinct: ["category"], select: { category: true }, orderBy: { category: "asc" } }),
      { dedupeBy: (row) => row.category, sort: (a, b) => a.category.localeCompare(b.category) },
    ),
    findManyAcross(
      (db) => db.adminAlert.findMany({ where: { acknowledgedAt: null }, orderBy: { createdAt: "desc" }, take: 5 }),
      { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 5 },
    ),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="Communications"
        title="Notification inbox & history"
        description="System-wide notification permissions. Open any record to read its full message in the shared detail dialog. Ordinary member notifications are visible only in this authorized Super Administrator view."
        actions={<Link href="/super-admin/system/alerts" className="btn-secondary">Security alerts</Link>}
      />
      {cleared ? <Notice tone="success">All in-app notifications were cleared.</Notice> : null}
      {clearError ? <Notice tone="error">Notifications could not be cleared ({clearError}).</Notice> : null}
      <div className="app-campus-tabs" role="tablist" aria-label="Notification recipient category">
        <Link href={filterHref("/super-admin/system/notifications", { q, category, filter: readFilter === "all" ? undefined : readFilter }, { context: "member" })} role="tab" aria-selected={context === "MEMBER"} className={`app-campus-tab ${context === "MEMBER" ? "app-campus-tab--active" : ""}`}>
          Member{memberUnread ? ` (${memberUnread})` : ""}
        </Link>
        <Link href={filterHref("/super-admin/system/notifications", { q, category, filter: readFilter === "all" ? undefined : readFilter }, { context: "admin" })} role="tab" aria-selected={context === "ADMIN"} className={`app-campus-tab ${context === "ADMIN" ? "app-campus-tab--active" : ""}`}>
          Admin{adminUnread ? ` (${adminUnread})` : ""}
        </Link>
      </div>
      <div className="app-campus-tabs" role="tablist" aria-label="Notification read filter">
        {([
          ["all", `All (${total})`],
          ["unread", `Unread (${unread})`],
          ["read", `Read (${Math.max(0, total - unread)})`],
        ] as const).map(([value, label]) => (
          <Link key={value} href={filterHref("/super-admin/system/notifications", { q, category, context: contextKey }, { filter: value === "all" ? undefined : value })} role="tab" aria-selected={readFilter === value} className={`app-campus-tab ${readFilter === value ? "app-campus-tab--active" : ""}`}>
            {label}
          </Link>
        ))}
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Records shown" value={notifications.length} hint="Latest 200 matching notifications" />
        <Stat label={`Unread ${context === "MEMBER" ? "member" : "admin"}`} value={unread} hint="Recipients have not opened these notifications" />
        <Stat label="Unresolved alerts" value={openAlerts.length} hint="Security and anomaly signals" />
      </div>
      {openAlerts.length > 0 ? (
        <Card title="System alerts needing review" description="Acknowledging an alert is handled in the security workspace." action={<Link href="/super-admin/system/alerts" className="text-xs font-semibold text-[var(--app-link)] hover:underline">Review alerts</Link>}>
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {openAlerts.map((alert) => (
              <li key={alert.id} className="flex flex-wrap items-center justify-between gap-2 py-2 first:pt-0 last:pb-0">
                <div className="min-w-0">
                  <p className="font-mono text-[10px] font-bold uppercase tracking-wide text-[var(--app-accent-text)]">{alert.category}</p>
                  <p className="mt-0.5 truncate text-[var(--app-text-secondary)]" title={alert.message}>{alert.message}</p>
                </div>
                <time className="text-[10px] text-[var(--app-text-subtle)]">{formatDateTimeWAT(alert.createdAt)}</time>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}
      {canPurge(actor) ? (
        <details className="surface-card rounded-xl p-4">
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
      <FilterBar action="/super-admin/system/notifications">
        <FilterSearch defaultValue={q} placeholder="Search title or member" label="Search notifications" />
        <FilterSelect name="category" label="Notification category" defaultValue={category ?? ""}>
          <option value="">All categories</option>
          {categories.map((row) => <option key={row.category} value={row.category}>{row.category}</option>)}
        </FilterSelect>
        <FilterSubmit />
        <input type="hidden" name="context" value={contextKey} />
        {readFilter !== "all" ? <input type="hidden" name="filter" value={readFilter} /> : null}
        <FilterResultCount count={notifications.length} noun="records" />
      </FilterBar>
      <FilterChips
        items={[
          ...(q ? [{ key: "q", label: `Search: ${q}`, href: filterHref("/super-admin/system/notifications", { q, category }, { q: undefined }) }] : []),
          ...(category ? [{ key: "category", label: category, href: filterHref("/super-admin/system/notifications", { q, category }, { category: undefined }) }] : []),
        ]}
        clearHref="/super-admin/system/notifications"
      />
      <Card title="Notification records" description="Read timestamps are shown only to the system administrator.">
        {notifications.length === 0 ? <EmptyState message="No notifications match this filter." /> : (
          <NotificationHistoryTable
            notifications={notifications.map((notification) => ({
              id: notification.id,
              title: notification.title,
              body: notification.body,
              category: notification.category,
              link: notification.link,
              createdAt: notification.createdAt.toISOString(),
              readAt: notification.readAt?.toISOString() ?? null,
              recipient: notification.user.name,
              scopeLabel: notification.recipientContext === "MEMBER"
                ? "Member"
                : `${notification.recipientScopeType ?? "SYSTEM"}${notification.recipientScopeId ? ` · ${notification.recipientScopeId.slice(0, 8)}` : ""}`,
              createdLabel: formatDateTimeWAT(notification.createdAt),
              readLabel: notification.readAt ? formatDateTimeWAT(notification.readAt) : "Unread",
            }))}
          />
        )}
      </Card>
    </div>
  );
}
