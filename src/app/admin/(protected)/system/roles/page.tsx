import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { ROLE_KEYS, ROLE_NAMES } from "@/lib/rbac/permissions";
import { grantRoleAction, revokeRoleAction } from "@/app/admin/actions";

export default async function SystemRolesPage() {
  const actor = await getAdminActor();
  if (!actor) return null;

  const [users, campuses, units, families, dcgGroups, roles, assignments] = await Promise.all([
    prisma.user.findMany({ where: { status: "ACTIVE" }, select: { id: true, name: true, email: true }, orderBy: { name: "asc" }, take: 1000 }),
    prisma.campus.findMany({ orderBy: { name: "asc" } }),
    prisma.unit.findMany({ where: { isActive: true }, include: { campus: { select: { key: true } } }, orderBy: [{ campus: { name: "asc" } }, { name: "asc" }] }),
    prisma.campusFamily.findMany({ where: { isActive: true }, include: { identity: true, campus: { select: { key: true } } }, orderBy: [{ campus: { name: "asc" } }, { identity: { level: "asc" } }] }),
    prisma.dcgGroup.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.role.findMany({ include: { rolePerms: { include: { permission: true } }, _count: { select: { assignments: true } } }, orderBy: { key: "asc" } }),
    prisma.roleAssignment.findMany({
      where: { effectiveUntil: null },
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
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="System · access control"
        title="Role assignments"
        description="Grant or revoke scoped administrative roles. Tags identify people; only role permissions grant access. The environment Super Administrator cannot be granted to a member account."
      />

      <Card title="Role catalog" description="Configured role templates and the permissions they currently carry.">
        <div className="grid gap-3 lg:grid-cols-2">
          {roles.map((role) => (
            <div key={role.id} className="rounded-xl border border-[var(--app-border)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-[var(--app-text)]">{ROLE_NAMES[role.key as keyof typeof ROLE_NAMES] ?? role.name}</p>
                  <p className="mt-0.5 font-mono text-[10px] uppercase tracking-wide text-[var(--app-text-subtle)]">{role.key}</p>
                </div>
                <span className="rounded-full bg-[var(--app-surface-muted)] px-2.5 py-1 text-[10px] font-semibold text-[var(--app-text-muted)]">{role._count.assignments} active</span>
              </div>
              <p className="mt-2 text-xs leading-5 text-[var(--app-text-muted)]">
                {role.rolePerms.length === 0 ? "Identification only — no administrative permissions." : role.rolePerms.map((row) => row.permission.key).join(" · ")}
              </p>
            </div>
          ))}
        </div>
      </Card>

      <Card title="Grant a role" description="Choose the member, role and exact scope. Scope is rechecked on every request.">
        <form action={grantRoleAction} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          <label className="field-label xl:col-span-2">
            Member
            <select name="userId" required className="field">
              <option value="">Select member</option>
              {users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}
            </select>
          </label>
          <label className="field-label">
            Role
            <select name="roleKey" required className="field">
              {ROLE_KEYS.filter((role) => role !== "SUPER_ADMIN").map((role) => <option key={role} value={role}>{ROLE_NAMES[role]}</option>)}
            </select>
          </label>
          <label className="field-label">
            Scope
            <select name="scopeType" required className="field">
              <option value="CAMPUS">Campus</option>
              <option value="UNIT">Unit</option>
              <option value="FAMILY">Family</option>
              <option value="DCG">DCG</option>
              <option value="SYSTEM">System (member role only)</option>
            </select>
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
            Gender restriction
            <select name="genderScope" className="field">
              <option value="">None</option>
              <option value="MALE">Male records only</option>
              <option value="FEMALE">Female records only</option>
            </select>
          </label>
          <div className="flex items-end">
            <PendingButton label="Grant role" pendingLabel="Granting…" className="btn-primary w-full" />
          </div>
        </form>
      </Card>

      <Card title="Active assignments" description="Every live role assignment across the system.">
        {assignments.length === 0 ? <EmptyState message="No active role assignments." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em] text-[var(--app-text-subtle)]">
                <tr>
                  <th className="px-3 py-3">Member</th>
                  <th className="px-3 py-3">Role</th>
                  <th className="px-3 py-3">Scope</th>
                  <th className="px-3 py-3">Gender</th>
                  <th className="px-3 py-3">Granted</th>
                  <th className="px-3 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--app-border)]">
                {assignments.map((assignment) => {
                  const scope =
                    assignment.campus?.name ??
                    (assignment.unit ? `${assignment.unit.name} (${assignment.unit.campus.key})` : null) ??
                    (assignment.family ? `${assignment.family.identity.name} (${assignment.family.campus.key})` : null) ??
                    assignment.dcgGroup?.name ??
                    "System";
                  return (
                    <tr key={assignment.id}>
                      <td className="px-3 py-3">
                        <p className="font-medium text-[var(--app-text-secondary)]">{assignment.user.name}</p>
                        <p className="text-xs text-[var(--app-text-muted)]">{assignment.user.email}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-[var(--app-text-secondary)]">{ROLE_NAMES[assignment.role.key as keyof typeof ROLE_NAMES] ?? assignment.role.name}</td>
                      <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{assignment.scopeType.toLowerCase()} · {scope}</td>
                      <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{assignment.genderScope ?? "—"}</td>
                      <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{assignment.effectiveFrom.toLocaleDateString("en-NG")}</td>
                      <td className="px-3 py-3">
                        <form action={revokeRoleAction} className="flex flex-wrap items-center gap-2">
                          <input type="hidden" name="assignmentId" value={assignment.id} />
                          <input name="reason" required placeholder="Reason" className="w-32 rounded-lg border border-[var(--app-border-strong)] bg-[var(--app-surface)] px-2 py-1.5 text-xs" />
                          <ConfirmSubmit
                            label="Revoke"
                            confirmLabel="Revoke access"
                            title="Revoke this role?"
                            description={`${assignment.user.name} will immediately lose the permissions granted by this assignment. Historical records are retained.`}
                            className="rounded-lg border border-red-200 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50"
                          />
                        </form>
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
