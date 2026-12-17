import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, canPurge } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { clearAuditLogsAction } from "@/app/admin/actions";
import { BULK_CLEANUP_CONFIRMATION } from "@/modules/system/bulk-cleanup.service";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";
import { scopedFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { FilterBar, FilterChips, FilterResultCount, FilterSearch, FilterSelect } from "@/components/app/FilterBar";

export default async function AuditPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; action?: string; cleared?: string; deleted?: string; clearError?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const query = await searchParams;
  const system = can(actor, "audit:read", {});
  const campusIds = actor.assignments
    .filter((a) => a.scopeType === "CAMPUS" && a.campusId && a.permissions.includes("audit:read"))
    .map((a) => a.campusId as string);
  if (!system && campusIds.length === 0) {
    return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have audit access.</p>;
  }

  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const search = query.q?.trim() ?? "";
  const selectedAction = query.action?.trim() ?? "";
  const scopeWhere = system ? {} : { actor: { campusId: { in: campusIds.length ? campusIds : ["none"] } } };
  const auditWhere = {
    AND: [
      scopeWhere,
      ...(search
        ? [
            {
              OR: [
                { action: { contains: search, mode: "insensitive" as const } },
                { entityType: { contains: search, mode: "insensitive" as const } },
                { reason: { contains: search, mode: "insensitive" as const } },
                { actorLabel: { contains: search, mode: "insensitive" as const } },
                { actor: { name: { contains: search, mode: "insensitive" as const } } },
              ],
            },
          ]
        : []),
      ...(selectedAction ? [{ action: selectedAction }] : []),
    ],
  };
  const [actionOptions, logs] = await Promise.all([
    prisma.auditLog.findMany({ distinct: ["action"], select: { action: true }, orderBy: { action: "asc" }, take: 60 }),
    actor.isSuperAdmin
      ? scopedFindMany(
          await superAdminCampusScope(),
          (db, _campusId, key) => db.auditLog.findMany({
            where: auditWhere,
            include: { actor: { select: { name: true, email: true } } },
            orderBy: { createdAt: "desc" },
            take: 200,
          }).then((rows) => rows.map((row) => ({ ...row, campusKey: key }))),
          { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 200 },
        )
      : (await prisma.auditLog.findMany({
          where: auditWhere,
          include: { actor: { select: { name: true, email: true } } },
          orderBy: { createdAt: "desc" },
          take: 200,
        })).map((row) => ({ ...row, campusKey: actor.campusKey ?? "GK" })),
  ]);

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Governance"
        title="Audit log"
        description="Actor, scope and before/after data for sensitive actions."
        actions={<ExportLinks type="audit" />}
      />
      {query.cleared ? (
        <Notice tone="success">
          {query.deleted ?? "0"} audit {(query.deleted ?? "0") === "1" ? "entry" : "entries"} cleared. The cleanup itself was recorded as a new audit entry.
        </Notice>
      ) : null}
      {query.clearError ? <Notice tone="error">Audit history could not be cleared ({query.clearError}).</Notice> : null}

      <FilterBar action={`${base}/audit`}>
        <FilterSearch defaultValue={search} placeholder="Search action, entity, actor or reason" label="Search audit log" />
        <FilterSelect name="action" label="Filter by action" defaultValue={selectedAction}>
          <option value="">All actions</option>
          {actionOptions.map((option) => (
            <option key={option.action} value={option.action}>{option.action}</option>
          ))}
        </FilterSelect>
        <FilterResultCount count={logs.length} noun="entries" />
      </FilterBar>
      <FilterChips
        clearHref={`${base}/audit`}
        items={[
          ...(search ? [{ key: "q", label: `Search: ${search}`, href: `${base}/audit?action=${encodeURIComponent(selectedAction)}` }] : []),
          ...(selectedAction
            ? [{ key: "action", label: `Action: ${selectedAction}`, href: `${base}/audit${search ? `?q=${encodeURIComponent(search)}` : ""}` }]
            : []),
        ]}
      />

      {logs.length === 0 ? <EmptyState message="No audit entries in your scope." /> : (
        <Card title={`Recent entries (${logs.length})`}>
          <div className="app-table-wrap">
            <table className="app-table min-w-[900px]">
              <thead>
                <tr>
                  {canPurge(actor) ? (
                    <th className="p-2">
                      <SelectAllCheckbox name="auditId" label="Select all audit entries on this page" />
                    </th>
                  ) : null}
                  <th>When</th>
                  <th>Actor</th>
                  <th>Action</th>
                  <th>Entity</th>
                  <th>Campus</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={`${log.campusKey}:${log.id}`}>
                    {canPurge(actor) ? (
                      <td className="p-2">
                        <input type="checkbox" name="auditId" value={`${log.campusKey}:${log.id}`} form="audit-cleanup-form" aria-label={`Select audit entry ${log.action}`} className="h-4 w-4" />
                      </td>
                    ) : null}
                    <td className="whitespace-nowrap text-[11px] text-[var(--app-text-muted)]">{log.createdAt.toISOString().slice(0, 16).replace("T", " ")}</td>
                    <td className="text-[11px]">{log.actor?.name ?? log.actorLabel ?? log.actorType}</td>
                    <td className="font-mono text-[11px]">{log.action}</td>
                    <td className="text-[11px]">{log.entityType}{log.entityId ? `:${log.entityId.slice(0, 8)}` : ""}</td>
                    <td className="text-[11px]">{log.campusKey}</td>
                    <td className="max-w-[18rem] truncate text-[11px] text-[var(--app-text-muted)]" title={log.reason ?? undefined}>{log.reason ?? "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
      {canPurge(actor) ? (
        <details className="surface-card rounded-xl p-4">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <span>
              <span className="text-sm font-semibold text-[var(--app-text)]">Clear audit history</span>
              <span className="mt-0.5 block text-xs leading-5 text-[var(--app-text-muted)]">
                Super Administrator only. Select rows below, use a date range, or leave both empty to clear every entry.
              </span>
            </span>
            <span className="shrink-0 rounded-full bg-red-50 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-red-700 ring-1 ring-inset ring-red-200">
              Destructive
            </span>
          </summary>
          <form
            id="audit-cleanup-form"
            action={clearAuditLogsAction}
            className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end"
          >
            <label className="field-label">
              From
              <input type="datetime-local" name="from" className="field" />
            </label>
            <label className="field-label">
              Until
              <input type="datetime-local" name="to" className="field" />
            </label>
            <label className="field-label">
              Reason
              <input name="reason" required placeholder="Why is audit history being cleared?" className="field" />
            </label>
            <label className="field-label">
              Type {BULK_CLEANUP_CONFIRMATION}
              <input name="confirmation" required autoComplete="off" spellCheck={false} placeholder={BULK_CLEANUP_CONFIRMATION} className="field font-mono" />
            </label>
            <div className="flex items-end xl:col-span-4">
              <ConfirmSubmit
                label="Delete matching audit logs"
                pendingLabel="Clearing…"
                confirmLabel="Delete audit logs"
                title="Permanently delete matching audit logs?"
                description="This removes audit history for the selected rows or date range. It cannot be undone and may affect later investigations. Export anything you need first."
                variant="danger"
                className="btn-danger px-3 py-2 text-xs"
              />
            </div>
            <p className="text-xs leading-5 text-[var(--app-text-muted)] sm:col-span-2 xl:col-span-4">
              Checked rows take precedence over the date range. With no checked rows and no dates, every audit entry is removed.
            </p>
          </form>
        </details>
      ) : null}

    </div>
  );
}
