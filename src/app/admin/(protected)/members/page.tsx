import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { can, canManageAdministrativeAssignments, canReadMember, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { listMembers, memberVisibility } from "@/modules/members/member.service";
import { prisma } from "@/lib/db/client";
import { setAccountStatusAction } from "@/app/admin/actions";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { MemberAvatar } from "@/components/MemberAvatar";
import { RowActionMenu } from "@/components/RowActionMenu";
import { Icon } from "@/components/dashboard/Icon";

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; campus?: string; level?: string; unit?: string; family?: string; updated?: string; deleted?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.isSuperAdmin ? "/super-admin" : "/admin";
  if (!hasPermissionAssignment(actor, ["members:read", "members:read.contact", "members:read.brothers", "members:read.sisters"])) {
    return <Notice tone="error">You do not have member directory access.</Notice>;
  }
  const { q, campus, level, unit, family, deleted, error } = await searchParams;
  const canDelete = can(actor, "system:manage", {});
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
      ? prisma.campusFamily.findMany({ where: { id: { in: familyIdsFor(actor, ["members:read", "members:read.brothers", "members:read.sisters"]) } }, select: { id: true, academicLevel: true, identity: { select: { name: true } } }, orderBy: { academicLevel: "asc" } })
      : Promise.resolve([]),
  ]);

  function canManageMember(member: (typeof members)[number]) {
    return (
      can(actor, "members:manage", { campusId: member.campusId }) ||
      (member.gender === "MALE" && can(actor, "members:manage.brothers", { campusId: member.campusId, subjectGender: "MALE" })) ||
      (member.gender === "FEMALE" && can(actor, "members:manage.sisters", { campusId: member.campusId, subjectGender: "FEMALE" }))
    );
  }

  function statusForm(member: (typeof members)[number]) {
    return (
      <form action={setAccountStatusAction} className="space-y-2 p-2">
        <input type="hidden" name="userId" value={member.id} />
        <select name="status" defaultValue={member.status} className="field text-xs">
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="GRADUATED">Graduated</option>
          <option value="DEACTIVATED">Deactivated</option>
        </select>
        <input name="reason" placeholder="Reason" required className="field text-xs" />
        <button className="btn-primary w-full px-2 py-1.5 text-xs">Save status</button>
      </form>
    );
  }

  const activeFilters = [q, campus, level, unit, family].filter(Boolean).length;

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="People"
        title="Members"
        description="Contact details require a separate permission. Brothers and Sisters cords only see their authorized gender records."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportLinks type="members" params={{ q, campus, unit, family, level }} />
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{members.length} shown</span>
          </div>
        }
      />
      {error ? <Notice tone="error">Action failed ({error}).</Notice> : null}
      {deleted ? <Notice tone="success">Member account permanently deleted. Personal file cleanup runs in the background.</Notice> : null}

      <form className="app-panel p-2" action={`${base}/members`}>
        <div className="flex flex-wrap items-center gap-2">
          <label className="relative min-w-[220px] flex-1">
            <span className="sr-only">Search members</span>
            <Icon name="search" className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--app-text-subtle)]" />
            <input name="q" defaultValue={q ?? ""} placeholder="Search name or email" className="field pl-8" />
          </label>
          <label>
            <span className="sr-only">Campus</span>
            <select name="campus" defaultValue={campus ?? ""} className="field w-auto min-w-32">
              <option value="">All campuses</option>
              {campuses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Academic level</span>
            <select name="level" defaultValue={level ?? ""} className="field w-auto">
              <option value="">All levels</option>
              {["100", "200", "300", "400", "500"].map((item) => <option key={item} value={item}>{item}L</option>)}
            </select>
          </label>
          <details className="relative">
            <summary className="btn-secondary cursor-pointer list-none px-3 py-2 text-xs [&::-webkit-details-marker]:hidden">More filters{activeFilters > 2 ? ` (${activeFilters})` : ""}</summary>
            <div className="absolute right-0 z-30 mt-2 grid w-64 gap-2 rounded-lg border border-[var(--app-border)] bg-[var(--app-popover)] p-3 shadow-xl">
              {filterUnits.length > 0 ? (
                <label className="field-label text-xs">
                  Unit
                  <select name="unit" defaultValue={unit ?? ""} className="field mt-1">
                    <option value="">All units</option>
                    {filterUnits.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
                  </select>
                </label>
              ) : null}
              {filterFamilies.length > 0 ? (
                <label className="field-label text-xs">
                  Forum
                  <select name="family" defaultValue={family ?? ""} className="field mt-1">
                    <option value="">All forums</option>
                    {filterFamilies.map((item) => <option key={item.id} value={item.id}>{item.identity.name} ({item.academicLevel}L)</option>)}
                  </select>
                </label>
              ) : null}
              <button className="btn-primary px-3 py-1.5 text-xs">Apply filters</button>
            </div>
          </details>
          <button type="submit" className="btn-secondary px-3 py-2 text-xs">Filter</button>
          {activeFilters > 0 ? <Link href={`${base}/members`} className="text-xs font-semibold text-[var(--app-text-muted)] hover:text-[var(--app-text)]">Clear</Link> : null}
        </div>
      </form>

      {members.length === 0 ? (
        <EmptyState message="No member records match your access." />
      ) : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[1120px]">
              <thead>
                <tr>
                  <th>Member</th>
                  <th>Campus</th>
                  <th>Department</th>
                  <th>Level</th>
                  <th>Units</th>
                  <th>Forum</th>
                  <th>Status</th>
                  <th>Contact</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const contact = canReadMember(actor, { ...member, unitIds: member.unitMemberships.map((m) => m.unitId), familyIds: member.familyMemberships.map((m) => m.familyId) }, can(actor, "members:read.contact", { campusId: member.campusId }));
                  const canManage = canManageMember(member);
                  const canManageAssignments = canManageAdministrativeAssignments(actor, member.campusId);
                  return (
                    <tr key={member.id}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar name={member.name} src={can(actor, "files:read.private", { campusId: member.campusId }) && member.photoFileId ? `/api/members/${member.id}/photo` : null} size="xs" />
                          <div className="min-w-0">
                            <Link href={`${base}/members/${member.id}`} className="font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">{member.name}</Link>
                            {contact ? <p className="mt-0.5 truncate text-[10px] text-[var(--app-text-muted)]">{member.email}</p> : null}
                          </div>
                        </div>
                      </td>
                      <td className="text-[var(--app-text-secondary)]">{member.campus?.key ?? "—"}</td>
                      <td className="max-w-[150px] truncate text-[var(--app-text-secondary)]">{member.department ?? "—"}</td>
                      <td className="text-[var(--app-text-secondary)]">{member.academicLevel ? `${member.academicLevel}L` : "—"}</td>
                      <td className="max-w-[150px] truncate text-[11px] text-[var(--app-text-muted)]">{member.unitMemberships.map((m) => m.unit.name).join(", ") || "—"}</td>
                      <td className="max-w-[130px] truncate text-[11px] text-[var(--app-text-muted)]">{member.familyMemberships.map((m) => `${m.family.identity.name}${m.family.academicLevel ? ` (${m.family.academicLevel}L)` : ""}`).join(", ") || "—"}</td>
                      <td><StatusBadge status={member.status} /></td>
                      <td className="text-[11px] text-[var(--app-text-muted)]">{contact ? member.phone ?? "No phone" : "Restricted"}</td>
                      <td className="text-right">
                        <RowActionMenu label={`Actions for ${member.name}`}>
                          <Link href={`${base}/members/${member.id}`} role="menuitem" className="app-menu-item">
                            {canManageAssignments ? "View / manage positions" : "View member"}
                          </Link>
                          {canManage ? <div className="border-t border-[var(--app-border)]">{statusForm(member)}</div> : null}
                          {canDelete ? <Link href={`${base}/members/${member.id}#delete-member`} role="menuitem" className="app-menu-item app-menu-danger">Delete member</Link> : null}
                        </RowActionMenu>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
