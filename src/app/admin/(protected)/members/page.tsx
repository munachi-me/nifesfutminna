import { getAdminActor } from "@/lib/auth/admin-server";
import { EmptyState, StatusBadge } from "@/components/ui";
import { can, canManageAdministrativeAssignments, canReadMember, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { listMembers, memberVisibility } from "@/modules/members/member.service";
import { prisma } from "@/lib/db/client";
import { setAccountStatusAction } from "@/app/admin/actions";
import Link from "next/link";

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; campus?: string; level?: string; unit?: string; family?: string; updated?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["members:read", "members:read.contact", "members:read.brothers", "members:read.sisters"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have member directory access.</p>;
  }
  const { q, campus, level, unit, family, updated, error } = await searchParams;
  const visibility = memberVisibility(actor);
  const campuses = await prisma.campus.findMany({
    where: visibility.allCampuses ? {} : { id: { in: visibility.campusIds.length ? visibility.campusIds : ["none"] } },
    orderBy: { name: "asc" },
  });
  const [members, filterUnits, filterFamilies] = await Promise.all([
    listMembers(actor, { search: q, campusId: campus, unitId: unit, familyId: family, academicLevel: level, take: 200 }),
    unitIdsFor(actor, ["members:read", "members:read.brothers", "members:read.sisters"]).length
      ? prisma.unit.findMany({ where: { id: { in: unitIdsFor(actor, ["members:read", "members:read.brothers", "members:read.sisters"]) } }, select: { id: true, name: true }, orderBy: { name: "asc" } })
      : Promise.resolve([]),
    familyIdsFor(actor, ["members:read", "members:read.brothers", "members:read.sisters"]).length
      ? prisma.campusFamily.findMany({ where: { id: { in: familyIdsFor(actor, ["members:read", "members:read.brothers", "members:read.sisters"]) } }, select: { id: true, identity: { select: { name: true, level: true } } }, orderBy: { identity: { level: "asc" } } })
      : Promise.resolve([]),
  ]);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-bold">Members</h1>
        <p className="mt-1 text-sm text-slate-600">
          Contact details require a separate permission. Brothers and Sisters cords only see their authorized gender records.
        </p>
      </div>
      {updated ? <p className="rounded-md bg-green-50 p-3 text-sm text-green-700">Member updated.</p> : null}
      {error ? <p className="rounded-md bg-red-50 p-3 text-sm text-red-700">Action failed ({error}).</p> : null}

      <form className="flex flex-wrap items-end gap-2" action="/admin/members">
        <label className="text-sm">
          Search
          <input name="q" defaultValue={q ?? ""} placeholder="Name or email" className="mt-1 rounded-md border border-slate-300 p-2 text-sm" />
        </label>
        <label className="text-sm">
          Campus
          <select name="campus" defaultValue={campus ?? ""} className="mt-1 rounded-md border border-slate-300 p-2 text-sm">
            <option value="">All permitted campuses</option>
            {campuses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>
        <label className="text-sm">
          Level
          <select name="level" defaultValue={level ?? ""} className="mt-1 rounded-md border border-slate-300 p-2 text-sm">
            <option value="">All levels</option>
            {["100", "200", "300", "400", "500"].map((item) => <option key={item} value={item}>{item}L</option>)}
          </select>
        </label>
        {filterUnits.length > 0 ? (
          <label className="text-sm">
            Unit
            <select name="unit" defaultValue={unit ?? ""} className="mt-1 rounded-md border border-slate-300 p-2 text-sm">
              <option value="">All permitted units</option>
              {filterUnits.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
        ) : null}
        {filterFamilies.length > 0 ? (
          <label className="text-sm">
            Family
            <select name="family" defaultValue={family ?? ""} className="mt-1 rounded-md border border-slate-300 p-2 text-sm">
              <option value="">All permitted families</option>
              {filterFamilies.map((item) => <option key={item.id} value={item.id}>{item.identity.name} ({item.identity.level}L)</option>)}
            </select>
          </label>
        ) : null}
        <button className="rounded-md bg-[var(--nifes-blue)] px-4 py-2 text-sm text-white">Filter</button>
      </form>

      {members.length === 0 ? <EmptyState message="No member records match your access." /> : (
        <div className="overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="min-w-full text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase text-slate-500">
              <tr>
                <th className="p-2">Name</th>
                <th className="p-2">Campus</th>
                <th className="p-2">Level</th>
                <th className="p-2">Units</th>
                <th className="p-2">Family</th>
                <th className="p-2">Status</th>
                <th className="p-2">Contact</th>
                <th className="p-2">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {members.map((member) => {
                const contact = canReadMember(actor, member, can(actor, "members:read.contact", { campusId: member.campusId }));
                const canManage =
                  can(actor, "members:manage", { campusId: member.campusId }) ||
                  (member.gender === "MALE" && can(actor, "members:manage.brothers", { campusId: member.campusId, subjectGender: "MALE" })) ||
                  (member.gender === "FEMALE" && can(actor, "members:manage.sisters", { campusId: member.campusId, subjectGender: "FEMALE" }));
                const canManageAssignments = canManageAdministrativeAssignments(actor, member.campusId);
                return (
                  <tr key={member.id}>
                    <td className="p-2">
                      {canManageAssignments ? (
                        <Link href={`/admin/members/${member.id}`} className="font-medium text-[var(--nifes-blue)] hover:underline">
                          {member.name}
                        </Link>
                      ) : (
                        <p className="font-medium">{member.name}</p>
                      )}
                      {contact ? <p className="text-xs text-slate-500">{member.email}</p> : null}
                    </td>
                    <td className="p-2">{member.campus?.key ?? "—"}</td>
                    <td className="p-2">{member.academicLevel ?? "—"}</td>
                    <td className="p-2 text-xs">{member.unitMemberships.map((m) => m.unit.name).join(", ") || "—"}</td>
                    <td className="p-2 text-xs">{member.familyMemberships.map((m) => m.family.identity.name).join(", ") || "—"}</td>
                    <td className="p-2"><StatusBadge status={member.status} /></td>
                    <td className="p-2 text-xs">{contact ? member.phone ?? "No phone" : "Restricted"}</td>
                    <td className="p-2">
                      {canManageAssignments ? (
                        <Link href={`/admin/members/${member.id}`} className="mb-1 block text-xs font-semibold text-[var(--nifes-blue)] hover:underline">
                          Manage positions
                        </Link>
                      ) : null}
                      {canManage ? (
                        <form action={setAccountStatusAction} className="flex items-center gap-1">
                          <input type="hidden" name="userId" value={member.id} />
                          <select name="status" defaultValue={member.status} className="rounded-md border border-slate-300 p-1 text-xs">
                            <option value="ACTIVE">Active</option>
                            <option value="SUSPENDED">Suspended</option>
                            <option value="GRADUATED">Graduated</option>
                            <option value="DEACTIVATED">Deactivated</option>
                          </select>
                          <input name="reason" placeholder="Reason" required className="w-24 rounded-md border border-slate-300 p-1 text-xs" />
                          <button className="text-xs text-[var(--nifes-blue)] hover:underline">Save</button>
                        </form>
                      ) : "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
