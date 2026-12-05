import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState } from "@/components/ui";
import { can } from "@/lib/rbac/authorize";
import { ROLE_KEYS } from "@/lib/rbac/permissions";
import { isStorageConfigured } from "@/lib/storage";
import { isEmailConfigured } from "@/modules/notifications/services/email.service";
import { formatBytes } from "@/lib/storage";
import {
  grantRoleAction,
  reconcileFybAction,
  revokeRoleAction,
  storageUsageAction,
} from "@/app/admin/actions";

export default async function SystemPage({
  searchParams,
}: {
  searchParams: Promise<{ granted?: string; revoked?: string; storage?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const { granted, revoked, storage, error } = await searchParams;
  if (!can(actor, "system:manage")) {
    return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">Super Administrator access is required.</p>;
  }

  const [users, campuses, units, families, dcgGroups, assignments, usage, emailRecords, alerts] = await Promise.all([
    prisma.user.findMany({ select: { id: true, name: true, email: true }, orderBy: { name: "asc" }, take: 500 }),
    prisma.campus.findMany({ orderBy: { name: "asc" } }),
    prisma.unit.findMany({ where: { isActive: true }, include: { campus: true }, orderBy: { name: "asc" } }),
    prisma.campusFamily.findMany({ where: { isActive: true }, include: { identity: true, campus: true }, orderBy: { identity: { level: "asc" } } }),
    prisma.dcgGroup.findMany({ where: { isActive: true }, orderBy: { name: "asc" } }),
    prisma.roleAssignment.findMany({
      where: { effectiveUntil: null },
      include: { user: { select: { name: true, email: true } }, role: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    prisma.storageUsageSnapshot.findFirst({ orderBy: { capturedAt: "desc" } }),
    prisma.emailDeliveryRecord.count(),
    prisma.adminAlert.findMany({ where: { acknowledgedAt: null }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">System administration</h1>
        <p className="mt-1 text-sm text-slate-600">
          Super Administrator is separate from ordinary campus leadership. Use it for configuration, permissions, security and maintenance.
        </p>
      </div>
      {granted ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Role granted.</p> : null}
      {revoked ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Role revoked.</p> : null}
      {storage ? <p className="rounded-md bg-slate-50 p-3 text-sm text-slate-700">Storage usage: {storage}</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Action failed ({error}).</p> : null}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Card title="Cloudinary"><p className="text-sm">{isStorageConfigured() ? "Configured" : "Not configured"}</p></Card>
        <Card title="Gmail SMTP"><p className="text-sm">{isEmailConfigured() ? "Configured" : "Not configured"}</p></Card>
        <Card title="Storage used"><p className="text-sm">{usage ? formatBytes(usage.storageBytes) : "No snapshot"}</p></Card>
        <Card title="Email delivery records"><p className="text-sm">{emailRecords}</p></Card>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <form action={storageUsageAction}>
          <button className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">Record storage usage</button>
        </form>
        <form action={reconcileFybAction}>
          <button className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm">Reconcile FYB Cord</button>
        </form>
        <a href="/admin/audit" className="rounded-md border border-slate-300 bg-white px-3 py-2 text-center text-sm">Open audit log</a>
      </div>

      <Card title="Grant a role">
        <form action={grantRoleAction} className="grid gap-2 sm:grid-cols-3">
          <label className="text-sm">
            Member
            <select name="userId" required className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm">
              <option value="">Select member</option>
              {users.map((user) => <option key={user.id} value={user.id}>{user.name} ({user.email})</option>)}
            </select>
          </label>
          <label className="text-sm">
            Role
            <select name="roleKey" required className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm">
              {ROLE_KEYS.map((role) => <option key={role} value={role}>{role.toLowerCase().replaceAll("_", " ")}</option>)}
            </select>
          </label>
          <label className="text-sm">
            Scope
            <select name="scopeType" required className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm">
              <option value="SYSTEM">System</option>
              <option value="CAMPUS">Campus</option>
              <option value="UNIT">Unit</option>
              <option value="FAMILY">Family</option>
              <option value="DCG">DCG</option>
            </select>
          </label>
          <label className="text-sm">
            Campus
            <select name="campusId" className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm">
              <option value="">Not applicable</option>
              {campuses.map((campus) => <option key={campus.id} value={campus.id}>{campus.name}</option>)}
            </select>
          </label>
          <label className="text-sm">
            Unit
            <select name="unitId" className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm">
              <option value="">Not applicable</option>
              {units.map((unit) => <option key={unit.id} value={unit.id}>{unit.name} ({unit.campus.key})</option>)}
            </select>
          </label>
          <label className="text-sm">
            Family
            <select name="familyId" className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm">
              <option value="">Not applicable</option>
              {families.map((family) => <option key={family.id} value={family.id}>{family.identity.name} ({family.campus.key})</option>)}
            </select>
          </label>
          <label className="text-sm">
            DCG group
            <select name="dcgGroupId" className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm">
              <option value="">Not applicable</option>
              {dcgGroups.map((group) => <option key={group.id} value={group.id}>{group.name}</option>)}
            </select>
          </label>
          <label className="text-sm">
            Gender restriction
            <select name="genderScope" className="mt-1 w-full rounded-md border border-slate-300 p-2 text-sm">
              <option value="">None</option>
              <option value="MALE">Male records only</option>
              <option value="FEMALE">Female records only</option>
            </select>
          </label>
          <div className="flex items-end">
            <button className="rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm text-white">Grant role</button>
          </div>
        </form>
      </Card>

      <Card title="Active role assignments">
        {assignments.length === 0 ? <EmptyState message="No active assignments." /> : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
                <tr>
                  <th className="p-2">Member</th>
                  <th className="p-2">Role</th>
                  <th className="p-2">Scope</th>
                  <th className="p-2">Gender</th>
                  <th className="p-2">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {assignments.map((assignment) => (
                  <tr key={assignment.id}>
                    <td className="p-2">{assignment.user.name}</td>
                    <td className="p-2 text-xs">{assignment.role.name}</td>
                    <td className="p-2 text-xs">{assignment.scopeType.toLowerCase()}</td>
                    <td className="p-2 text-xs">{assignment.genderScope ?? "—"}</td>
                    <td className="p-2">
                      <form action={revokeRoleAction} className="flex items-center gap-1">
                        <input type="hidden" name="assignmentId" value={assignment.id} />
                        <input name="reason" placeholder="Reason" required className="w-24 rounded-md border border-slate-300 p-1 text-xs" />
                        <button className="text-xs text-red-600 hover:underline">Revoke</button>
                      </form>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Security and anomaly alerts">
        {alerts.length === 0 ? <EmptyState message="No unresolved alerts." /> : (
          <ul className="divide-y divide-slate-100 text-sm">
            {alerts.map((alert) => (
              <li key={alert.id} className="py-2">
                <p className="font-mono text-xs">{alert.category}</p>
                <p>{alert.message}</p>
                <p className="text-xs text-slate-500">{alert.createdAt.toISOString().slice(0, 16).replace("T", " ")}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
