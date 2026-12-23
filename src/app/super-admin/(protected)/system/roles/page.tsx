import { headers } from "next/headers";
import { requireSuperAdmin } from "@/lib/auth/super-admin-server";
import { prisma } from "@/lib/db/client";
import { findCampusRowsAcross, findManyAcross } from "@/lib/db/cross-campus";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";
import { BulkActionBar } from "@/components/app/BulkActionBar";
import { RowActionMenu } from "@/components/RowActionMenu";
import { ROLE_KEYS, ROLE_NAMES } from "@/lib/rbac/permissions";
import { campusShortName } from "@/lib/campus-label";
import { bulkRevokeRoleAction, grantRoleAction, revokeRoleAction } from "@/app/admin/actions";
import { MemberCombobox, type PickerMember } from "@/components/app/MemberCombobox";
import { memberPositions } from "@/modules/members/member-positions";
import { CampusTabs } from "@/components/app/CampusTabs";
import { EntityFormDialog } from "@/components/crud/EntityFormDialog";
import { FormField, FormGrid } from "@/components/crud/FormField";

export default async function SystemRolesPage({
  searchParams,
}: {
  searchParams: Promise<{ bulk?: string; bulkFailed?: string; revoked?: string; error?: string }>;
}) {
  await requireSuperAdmin();
  const { bulk, bulkFailed, revoked, error } = await searchParams;
  const workspaceBase = (await headers()).get("x-nifes-base-path");
  const pathCampus = /\/campuses\/([^/]+)/.exec(workspaceBase ?? "")?.[1];
  const campusFilterKey = pathCampus?.toUpperCase();
  const campusBasePath = `${workspaceBase ?? "/super-admin"}/system/roles`;

  const [users, campuses, units, families, dcgGroups, roleRows, assignments] = await Promise.all([
    findManyAcross(
      (db) => db.user.findMany({
        where: { status: "ACTIVE", ...(campusFilterKey ? { campus: { key: campusFilterKey } } : {}) },
        select: {
          id: true,
          name: true,
          campus: { select: { key: true } },
          academicLevel: true,
          department: true,
          photoFileId: true,
          unitMemberships: { where: { status: "ACTIVE" }, select: { role: true, unit: { select: { name: true, headDesignation: true } } } },
          familyHeadTerms: { where: { endedAt: null }, select: { family: { select: { academicLevel: true, identity: { select: { name: true } } } } } },
        executiveAssignments: { where: { status: "ACTIVE", category: { in: ["ASSISTANT_BROTHERS_CORD", "ASSISTANT_SISTERS_CORD"] } }, select: { category: true, title: true, status: true } },
          leadershipAssignments: {
            where: { OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: new Date() } }] },
            select: { position: { select: { key: true, title: true } } },
          },
        },
        orderBy: { name: "asc" },
        take: 1000,
      }),
      { sort: (a, b) => a.name.localeCompare(b.name), take: 1000 },
    ),
    findCampusRowsAcross((db) => db.campus.findMany({ orderBy: { sortOrder: "asc" } })),
    findManyAcross(
      (db) => db.unit.findMany({ where: { isActive: true }, include: { campus: { select: { key: true } } }, orderBy: [{ campus: { sortOrder: "asc" } }, { name: "asc" }] }),
      { sort: (a, b) => a.campus.key.localeCompare(b.campus.key) || a.name.localeCompare(b.name) },
    ),
    findManyAcross(
      (db) => db.campusFamily.findMany({ where: { isActive: true }, include: { identity: true, campus: { select: { key: true } } }, orderBy: [{ campus: { sortOrder: "asc" } }, { academicLevel: "asc" }] }),
      { sort: (a, b) => a.campus.key.localeCompare(b.campus.key) || a.academicLevel.localeCompare(b.academicLevel) },
    ),
    findManyAcross(
      (db) => db.dcgGroup.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
      { sort: (a, b) => a.name.localeCompare(b.name) },
    ),
    prisma.role.findMany({ include: { rolePerms: { include: { permission: true } }, _count: { select: { assignments: true } } }, orderBy: { key: "asc" } }),
    findManyAcross(
      (db) => db.roleAssignment.findMany({
        where: {
          effectiveUntil: null,
          ...(campusFilterKey ? { OR: [
            { campus: { key: campusFilterKey } },
            { unit: { campus: { key: campusFilterKey } } },
            { family: { campus: { key: campusFilterKey } } },
            { dcgGroup: { campus: { key: campusFilterKey } } },
          ] } : {}),
        },
        include: {
          user: { select: { name: true, email: true } },
          role: true,
          campus: true,
          unit: { include: { campus: { select: { key: true } } } },
          family: { include: { identity: true, campus: { select: { key: true } } } },
          dcgGroup: true,
        },
        orderBy: { createdAt: "desc" },
        take: 300,
      }),
      { sort: (a, b) => b.createdAt.getTime() - a.createdAt.getTime(), take: 300 },
    ),
  ]);
  const roleMap = new Map<string, (typeof roleRows)[number]>();
  for (const role of roleRows) {
    const existing = roleMap.get(role.key);
    if (existing) existing._count.assignments += role._count.assignments;
    else roleMap.set(role.key, { ...role, _count: { ...role._count } });
  }
  const roles = [...roleMap.values()].sort((a, b) => a.key.localeCompare(b.key));

  const selectedCampus = campuses.find((campus) => campus.key === campusFilterKey);
  const pickerMembers: PickerMember[] = users.map((user) => ({
    id: user.id,
    name: user.name,
    campusKey: user.campus?.key ?? null,
    academicLevel: user.academicLevel,
    department: user.department,
    photoUrl: user.photoFileId ? `/api/members/${user.id}/photo` : null,
    positions: memberPositions(user),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · access control"
        title="Role assignments"
        description="Grant or revoke scoped administrative roles. Tags identify people; only role permissions grant access. The environment Super Administrator cannot be granted to a member account."
        actions={
          <EntityFormDialog
            triggerLabel="Grant role"
            triggerIcon="plus"
            title="Grant a role"
            description="Choose the member, role and exact scope. Scope is rechecked on every request."
            action={grantRoleAction}
            submitLabel="Grant role"
            pendingLabel="Granting…"
            size="xl"
          >
            <input type="hidden" name="returnTo" value={campusBasePath} />
            <FormGrid>
              <div className="sm:col-span-2">
                <MemberCombobox members={pickerMembers} label="Member" placeholder="Search member by name" required />
              </div>
              <FormField label="Role" required>
                <select name="roleKey" required className="field">
                  {ROLE_KEYS.filter((role) => role !== "SUPER_ADMIN").map((role) => <option key={role} value={role}>{ROLE_NAMES[role]}</option>)}
                </select>
              </FormField>
              <FormField label="Scope" required>
                <select name="scopeType" required className="field">
                  <option value="CAMPUS">Campus</option>
                  <option value="UNIT">Unit</option>
                  <option value="FAMILY">Family</option>
                  <option value="DCG">DCG</option>
                  <option value="SYSTEM">System (member role only)</option>
                </select>
              </FormField>
              <FormField label="Campus">
                <select name="campusId" className="field" defaultValue={selectedCampus?.id ?? ""}>
                  <option value="">Not applicable</option>
                  {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
                </select>
              </FormField>
              <FormField label="Unit">
                <select name="unitId" className="field">
                  <option value="">Not applicable</option>
                  {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.campus.key})</option>)}
                </select>
              </FormField>
              <FormField label="Family">
                <select name="familyId" className="field">
                  <option value="">Not applicable</option>
                  {families.map((family) => <option key={family.id} value={family.id}>{family.identity.name} ({family.campus.key})</option>)}
                </select>
              </FormField>
              <FormField label="DCG group">
                <select name="dcgGroupId" className="field">
                  <option value="">Not applicable</option>
                  {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
                </select>
              </FormField>
              <FormField label="Gender restriction">
                <select name="genderScope" className="field">
                  <option value="">None</option>
                  <option value="MALE">Male records only</option>
                  <option value="FEMALE">Female records only</option>
                </select>
              </FormField>
            </FormGrid>
          </EntityFormDialog>
        }
      />

      {pathCampus ? (
        <CampusTabs
          campuses={campuses.map((campus) => ({ id: campus.id, key: campus.key, name: campus.name }))}
          selectedKey={selectedCampus?.key}
          basePath={campusBasePath}
          canSwitch
          includeAll
          allLabel="All campuses"
        />
      ) : null}
      {revoked ? <Notice tone="success">Administrative assignment deleted. The member account is kept.</Notice> : null}
      {error ? <Notice tone="error">That assignment could not be changed ({error}).</Notice> : null}
      {bulk !== undefined ? (
        <Notice tone={Number(bulkFailed) > 0 ? "warning" : "success"}>
          {bulk} admin assignment{bulk === "1" ? "" : "s"} deleted
          {Number(bulkFailed) > 0 ? `; ${bulkFailed} could not be deleted because of permissions or record state.` : "."}
        </Notice>
      ) : null}
      <p className="text-xs text-[var(--app-text-muted)]">{assignments.length} active assignment{assignments.length === 1 ? "" : "s"} in this context.</p>

      <Card title="Role catalog" description="Configured role templates and the permissions they currently carry.">
        <ul className="divide-y divide-[var(--app-border)]">
          {roles.map((role) => (
            <li key={role.id} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-2">
                  <p className="text-xs font-semibold text-[var(--app-text)]">{ROLE_NAMES[role.key as keyof typeof ROLE_NAMES] ?? role.name}</p>
                  <p className="font-mono text-[9px] uppercase tracking-wide text-[var(--app-text-subtle)]">{role.key}</p>
                </div>
                <p className="mt-0.5 line-clamp-1 text-[10px] leading-4 text-[var(--app-text-muted)]">
                  {role.rolePerms.length === 0 ? "Identification only — no administrative permissions." : role.rolePerms.map((row) => row.permission.key).join(" · ")}
                </p>
              </div>
              <span className="shrink-0 text-[10px] font-medium text-[var(--app-text-subtle)]">{role._count.assignments} active</span>
            </li>
          ))}
        </ul>
      </Card>

      <Card title="Active assignments" description="Every live role assignment across the system.">
        <BulkActionBar
          formId="role-assignments-bulk"
          selectedName="roleAssignmentId"
          action={bulkRevokeRoleAction}
          noun="admin assignments"
          returnTo={campusBasePath}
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
        {assignments.length === 0 ? <EmptyState message="No active role assignments." /> : (
          <div className="app-table-wrap">
            <table className="app-table min-w-full">
              <thead>
                <tr>
                  <th className="w-8"><SelectAllCheckbox name="roleAssignmentId" label="Select all active admin assignments on this page" /></th>
                  <th>Member</th>
                  <th>Role</th>
                  <th>Scope</th>
                  <th>Gender</th>
                  <th>Granted</th>
                  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr>
              </thead>
              <tbody>
                {assignments.map((assignment) => {
                  const campusKey =
                    assignment.campus?.key ??
                    assignment.unit?.campus.key ??
                    assignment.family?.campus.key ??
                    null;
                  const scope =
                    (assignment.campus ? campusShortName(assignment.campus.name) : null) ??
                    (assignment.unit ? `${assignment.unit.name} (${assignment.unit.campus.key})` : null) ??
                    (assignment.family ? `${assignment.family.identity.name} (${assignment.family.campus.key})` : null) ??
                    assignment.dcgGroup?.name ??
                    "System";
                  return (
                    <tr key={`${campusKey ?? "SYSTEM"}:${assignment.id}`}>
                      <td className="w-8">
                        <input
                          type="checkbox"
                          form="role-assignments-bulk"
                          name="roleAssignmentId"
                          value={`${campusKey ?? "SYSTEM"}:${assignment.id}`}
                          aria-label={`Select ${assignment.user.name} ${ROLE_NAMES[assignment.role.key as keyof typeof ROLE_NAMES] ?? assignment.role.name}`}
                          className="h-4 w-4"
                        />
                      </td>
                      <td>
                        <p className="font-medium text-[var(--app-text-secondary)]">{assignment.user.name}</p>
                        <p className="text-[10px] text-[var(--app-text-muted)]">{assignment.user.email}</p>
                      </td>
                      <td className="text-[11px] text-[var(--app-text-secondary)]">{ROLE_NAMES[assignment.role.key as keyof typeof ROLE_NAMES] ?? assignment.role.name}</td>
                      <td className="text-[11px] text-[var(--app-text-muted)]">{assignment.scopeType.toLowerCase()} · {scope}</td>
                      <td className="text-[11px] text-[var(--app-text-muted)]">{assignment.genderScope ?? "—"}</td>
                      <td className="text-[11px] text-[var(--app-text-muted)]">{assignment.effectiveFrom.toLocaleDateString("en-NG")}</td>
                      <td className="app-action-cell">
                        <RowActionMenu label={`Actions for ${assignment.user.name}`}>
                          <form action={revokeRoleAction} data-row-menu-keep-open>
                            <input type="hidden" name="assignmentId" value={assignment.id} />
                            {campusKey ? <input type="hidden" name="campusKey" value={campusKey} /> : null}
                            <input type="hidden" name="returnTo" value={campusBasePath} />
                            <ConfirmSubmit
                              label="Delete"
                              pendingLabel="Deleting…"
                              confirmLabel="Delete"
                              title="Delete this admin assignment?"
                              description={`${assignment.user.name} will immediately lose the permissions granted by this assignment. The member account and historical records are kept.`}
                              className="app-menu-item app-menu-danger w-full justify-start"
                              icon="trash"
                            />
                          </form>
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
