import Link from "next/link";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { campusRelationWhere, globalCount, globalFindMany, superAdminCampusScope } from "@/lib/super-admin/campus-scope";
import { Card, EmptyState, Notice, PageHeader, Stat } from "@/components/ui";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";
import { BulkActionBar } from "@/components/app/BulkActionBar";
import { RowActionMenu } from "@/components/RowActionMenu";
import { ROLE_NAMES } from "@/lib/rbac/permissions";
import { campusShortName } from "@/lib/campus-label";
import { bulkRevokeRoleAction, revokeRoleAction } from "@/app/admin/actions";

function assignmentCampusKey(assignment: {
  campus?: { key: string } | null;
  unit?: { campus?: { key: string } | null } | null;
  family?: { campus?: { key: string } | null } | null;
  dcgGroup?: { campus?: { key: string } | null } | null;
}): string | null {
  return assignment.campus?.key
    ?? assignment.unit?.campus?.key
    ?? assignment.family?.campus?.key
    ?? assignment.dcgGroup?.campus?.key
    ?? null;
}

export default async function AccessReviewPage({
  searchParams,
}: {
  searchParams: Promise<{ revoked?: string; error?: string; bulk?: string; bulkFailed?: string }>;
}) {
  await requireSuperAdmin();
  const { revoked, error, bulk, bulkFailed } = await searchParams;
  const scope = await superAdminCampusScope();

  const [assignments, ended, members] = await Promise.all([
    globalFindMany(
      (db) => db.roleAssignment.findMany({
        where: { effectiveUntil: null, ...campusRelationWhere(scope.key) },
        include: {
          user: { select: { id: true, name: true, email: true, status: true } },
          role: true,
          campus: true,
          unit: { include: { campus: { select: { key: true } } } },
          family: { include: { identity: true, campus: { select: { key: true } } } },
          dcgGroup: { include: { campus: { select: { key: true } } } },
        },
        orderBy: [{ role: { key: "asc" } }, { createdAt: "desc" }],
      }),
      { sort: (a, b) => a.role.key.localeCompare(b.role.key) || b.createdAt.getTime() - a.createdAt.getTime() },
    ),
    globalFindMany(
      (db) => db.roleAssignment.findMany({
        where: { effectiveUntil: { not: null }, ...campusRelationWhere(scope.key) },
        include: {
          user: { select: { name: true } },
          role: true,
          campus: true,
          unit: { include: { campus: { select: { key: true } } } },
          family: { include: { identity: true, campus: { select: { key: true } } } },
          dcgGroup: { include: { campus: { select: { key: true } } } },
        },
        orderBy: { effectiveUntil: "desc" },
        take: 20,
      }),
      { sort: (a, b) => (b.effectiveUntil?.getTime() ?? 0) - (a.effectiveUntil?.getTime() ?? 0), take: 20 },
    ),
    globalCount((db) => db.user.count({ where: { status: "ACTIVE", ...(scope.key ? { campus: { key: scope.key } } : {}) } })),
  ]);

  const campusCount = new Set(assignments.map((assignment) => assignment.campusId).filter(Boolean)).size;
  const unitCount = new Set(assignments.map((assignment) => assignment.unitId).filter(Boolean)).size;
  const familyCount = new Set(assignments.map((assignment) => assignment.familyId).filter(Boolean)).size;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · security"
        title="Access review"
        description="Review every live administrative assignment, its scope and its current holder. Revoking an assignment ends access immediately while preserving history."
      />

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Active members" value={members} />
        <Stat label="Live assignments" value={assignments.length} />
        <Stat label="Campuses with access" value={campusCount} />
        <Stat label="Scoped forums / units" value={`${unitCount} / ${familyCount}`} />
      </div>

      {revoked ? <Notice tone="success">Administrative assignment deleted. The member account is kept.</Notice> : null}
      {error ? <Notice tone="error">That assignment could not be changed ({error}).</Notice> : null}
      {bulk !== undefined ? (
        <Notice tone={Number(bulkFailed) > 0 ? "warning" : "success"}>
          {bulk} admin assignment{bulk === "1" ? "" : "s"} deleted
          {Number(bulkFailed) > 0 ? `; ${bulkFailed} could not be deleted because of permissions or record state.` : "."}
        </Notice>
      ) : null}
      <BulkActionBar
        formId="access-role-assignments-bulk"
        selectedName="roleAssignmentId"
        action={bulkRevokeRoleAction}
        noun="admin assignments"
        returnTo="/super-admin/system/access"
        actions={[
          {
            label: "Delete",
            value: "delete",
            tone: "danger",
            icon: "trash",
            confirmTitle: "Delete selected admin assignments?",
            confirmDescription: "Selected admin assignments will be removed. The members' accounts and historical records are kept.",
          },
        ]}
      />
      <Card title="Live assignments" description="Assignments are grouped by role so unusual or duplicate access is easy to spot.">
        {assignments.length === 0 ? <EmptyState message="No live administrative assignments." /> : (
          <div className="space-y-5">
            <div className="flex items-center gap-2 text-xs text-[var(--app-text-muted)]">
              <SelectAllCheckbox name="roleAssignmentId" label="Select all live admin assignments on this page" />
              <span>Select all live assignments</span>
            </div>
            {Object.entries(
              assignments.reduce<Record<string, typeof assignments>>((groups, assignment) => {
                const key = ROLE_NAMES[assignment.role.key as keyof typeof ROLE_NAMES] ?? assignment.role.name;
                groups[key] = [...(groups[key] ?? []), assignment];
                return groups;
              }, {}),
            ).map(([role, roleAssignments]) => (
              <div key={role}>
                <div className="flex items-center justify-between gap-3">
                  <h3 className="text-sm font-semibold text-[var(--app-text)]">{role}</h3>
                  <span className="text-xs text-[var(--app-text-muted)]">{roleAssignments.length} active</span>
                </div>
                <ul className="mt-2 divide-y divide-[var(--app-border)] rounded-xl border border-[var(--app-border)]">
                  {roleAssignments.map((assignment) => {
                    const scope = (assignment.campus ? campusShortName(assignment.campus.name) : null) ?? assignment.unit?.name ?? assignment.family?.identity.name ?? assignment.dcgGroup?.name ?? "System-wide";
                    const campusKey = assignmentCampusKey(assignment);
                    return (
                      <li key={assignment.id} className="flex flex-wrap items-center justify-between gap-3 p-3 text-sm">
                        <input
                          type="checkbox"
                          form="access-role-assignments-bulk"
                          name="roleAssignmentId"
                          value={`${campusKey ?? "SYSTEM"}:${assignment.id}`}
                          aria-label={`Select ${assignment.user.name} ${role}`}
                          className="h-4 w-4 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <Link href={campusKey ? `/super-admin/campuses/${campusKey.toLowerCase()}/members/${assignment.user.id}` : `/super-admin/members/${assignment.user.id}`} className="font-medium text-[var(--app-link)] hover:underline">{assignment.user.name}</Link>
                          <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">
                            {assignment.scopeType.toLowerCase()} · {scope}
                            {assignment.genderScope ? ` · ${assignment.genderScope.toLowerCase()} records only` : ""}
                          </p>
                        </div>
                        <RowActionMenu label={`Actions for ${assignment.user.name}`}>
                          <form action={revokeRoleAction} data-row-menu-keep-open>
                            <input type="hidden" name="assignmentId" value={assignment.id} />
                            {campusKey ? <input type="hidden" name="campusKey" value={campusKey} /> : null}
                            <input type="hidden" name="returnTo" value="/super-admin/system/access" />
                            <ConfirmSubmit
                              label="Delete"
                              pendingLabel="Deleting…"
                              confirmLabel="Delete"
                              title="Delete this admin assignment?"
                              description={`${assignment.user.name} will immediately lose the ${role} permissions. The member account and historical records are kept.`}
                              className="app-menu-item app-menu-danger w-full justify-start"
                              icon="trash"
                            />
                          </form>
                        </RowActionMenu>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card title="Recently ended" description="Revoked and expired assignments remain in the audit trail.">
        {ended.length === 0 ? <EmptyState message="No ended assignments." /> : (
          <ul className="divide-y divide-[var(--app-border)] text-sm">
            {ended.map((assignment) => {
              const scope = (assignment.campus ? campusShortName(assignment.campus.name) : null) ?? assignment.unit?.name ?? assignment.family?.identity.name ?? assignment.dcgGroup?.name ?? "System-wide";
              return (
                <li key={assignment.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0">
                  <span className="text-[var(--app-text-secondary)]">{assignment.user.name} · {ROLE_NAMES[assignment.role.key as keyof typeof ROLE_NAMES] ?? assignment.role.name}</span>
                  <span className="text-xs text-[var(--app-text-muted)]">{scope} · ended {assignment.effectiveUntil?.toLocaleDateString("en-NG")}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
