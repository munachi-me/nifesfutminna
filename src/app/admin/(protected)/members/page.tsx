import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { can, canManageAdministrativeAssignments, canReadMember, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { listMembers } from "@/modules/members/member.service";
import { prisma } from "@/lib/db/client";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { MemberAvatar } from "@/components/MemberAvatar";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { AttendanceKpi } from "@/components/members/AttendanceKpi";
import { EMPTY_ATTENDANCE_KPI, getAttendanceKpis } from "@/modules/attendance/attendance-kpi.service";
import { PendingButton } from "@/components/PendingButton";
import { RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { CampusTabs } from "@/components/app/CampusTabs";
import { FilterBar, FilterChips, FilterPopover, FilterResultCount, FilterSearch, FilterSelect } from "@/components/app/FilterBar";
import { PositionBadges } from "@/components/app/PositionBadges";
import { filterHref } from "@/lib/filters";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { memberPositions } from "@/modules/members/member-positions";
import { isValidContactPhone, phoneHref } from "@/modules/leadership/leadership.rules";

const MEMBER_PERMISSIONS = ["members:read", "members:read.contact", "members:read.brothers", "members:read.sisters"] as const;

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; campus?: string; level?: string; unit?: string; family?: string; updated?: string; deleted?: string; cleanup?: string; error?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, [...MEMBER_PERMISSIONS])) {
    return <Notice tone="error">You do not have member directory access.</Notice>;
  }
  const { q, campus, level, unit, family, deleted, cleanup, error } = await searchParams;
  const canDelete = can(actor, "system:manage", {});
  const campusContext = await resolveCampusContext(actor, [...MEMBER_PERMISSIONS], campus);
  const selectedCampus = campusContext.selected;
  const scopedUnitIds = unitIdsFor(actor, [...MEMBER_PERMISSIONS]);
  const scopedFamilyIds = familyIdsFor(actor, [...MEMBER_PERMISSIONS]);

  const [members, filterUnits, filterFamilies] = await Promise.all([
    listMembers(actor, {
      search: q,
      campusId: selectedCampus?.id,
      unitId: unit,
      familyId: family,
      academicLevel: level,
      take: 200,
    }),
    prisma.unit.findMany({
      where: {
        isActive: true,
        ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
        ...(scopedUnitIds.length ? { id: { in: scopedUnitIds } } : {}),
      },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: {
        isActive: true,
        ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
        ...(scopedFamilyIds.length ? { id: { in: scopedFamilyIds } } : {}),
      },
      select: { id: true, academicLevel: true, identity: { select: { name: true } } },
      orderBy: { academicLevel: "asc" },
    }),
  ]);

  const attendance = await getAttendanceKpis(
    members.map((member) => member.id),
    selectedCampus ? { campusId: selectedCampus.id } : {},
  );

  function canManageMember(member: (typeof members)[number]) {
    return (
      can(actor, "members:manage", { campusId: member.campusId }) ||
      (member.gender === "MALE" && can(actor, "members:manage.brothers", { campusId: member.campusId, subjectGender: "MALE" })) ||
      (member.gender === "FEMALE" && can(actor, "members:manage.sisters", { campusId: member.campusId, subjectGender: "FEMALE" }))
    );
  }

  const query = { q, campus: selectedCampus?.key.toLowerCase(), level, unit, family };
  const activeFilters = [
    q ? { key: "q", label: `Search: ${q}`, href: filterHref(`${base}/members`, query, { q: undefined }) } : null,
    level ? { key: "level", label: `${level}L`, href: filterHref(`${base}/members`, query, { level: undefined }) } : null,
    unit ? { key: "unit", label: filterUnits.find((item) => item.id === unit)?.name ?? "Unit", href: filterHref(`${base}/members`, query, { unit: undefined }) } : null,
    family ? { key: "family", label: filterFamilies.find((item) => item.id === family)?.identity.name ?? "Family", href: filterHref(`${base}/members`, query, { family: undefined }) } : null,
  ].filter((item): item is { key: string; label: string; href: string } => Boolean(item));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="People"
        title="Members"
        description="Campus context controls the records and assignment candidates. Contact details require a separate permission."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportLinks type="members" params={{ q, campus: selectedCampus?.id, unit, family, level }} />
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{members.length} shown</span>
          </div>
        }
      />
      {error ? <Notice tone="error">Action failed ({error}).</Notice> : null}
      {cleanup ? (
        <Notice tone="warning">Member account deleted, but Cloudinary cleanup is still pending. A durable retry job is queued; Super Administrators can retry it in Cleanup &amp; health.</Notice>
      ) : deleted ? (
        <Notice tone="success">Member account permanently deleted. Personal file cleanup completed.</Notice>
      ) : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/members`}
        params={{ q, level, unit, family }}
        canSwitch={campusContext.canSwitch}
      />

      <FilterBar action={`${base}/members`}>
        <FilterSearch defaultValue={q} placeholder="Search name, email or official position" label="Search members by name, email or official position" />
        <FilterSelect name="level" label="Academic level" defaultValue={level ?? ""}>
          <option value="">All levels</option>
          {["100", "200", "300", "400", "500"].map((item) => <option key={item} value={item}>{item}L</option>)}
        </FilterSelect>
        <FilterPopover label="More filters" activeCount={[unit, family].filter(Boolean).length}>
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
              Family
              <select name="family" defaultValue={family ?? ""} className="field mt-1">
                <option value="">All families</option>
                {filterFamilies.map((item) => <option key={item.id} value={item.id}>{item.identity.name} ({item.academicLevel}L)</option>)}
              </select>
            </label>
          ) : null}
        </FilterPopover>
        <PendingButton label="Apply" pendingLabel="Applying…" variant="secondary" className="app-filter-trigger" />
        <FilterResultCount count={members.length} noun="members" />
      </FilterBar>

      <FilterChips items={activeFilters} clearHref={filterHref(`${base}/members`, { campus: selectedCampus?.key.toLowerCase() })} />

      {!selectedCampus ? (
        <EmptyState message="No campus is available in your administrative scope." />
      ) : members.length === 0 ? (
        <EmptyState message="No member records match these filters." />
      ) : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[1180px]">
              <thead>
                <tr>
                  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                  <th>Member</th>
                  <th>Position</th>
                  <th>Campus</th>
                  <th>Family</th>
                  <th>Unit</th>
                  <th>Attendance</th>
                  <th>Level</th>
                  <th>Department</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const canManage = canManageMember(member);
                  const canManageAssignments = canManageAdministrativeAssignments(actor, member.campusId);
                  const contact = canReadMember(actor, { ...member, unitIds: member.unitMemberships.map((m) => m.unitId), familyIds: member.familyMemberships.map((m) => m.familyId) }, can(actor, "members:read.contact", { campusId: member.campusId }));
                  const families = member.familyMemberships.map((m) => `${m.family.identity.name} (${m.family.academicLevel}L)`);
                  const units = member.unitMemberships.map((m) => m.unit.name);
                  const phone = contact && isValidContactPhone(member.phone) ? member.phone : null;
                  return (
                    <ClickableTableRow key={member.id} href={`${base}/members/${member.id}`}>
                      <td className="app-action-cell">
                        <RowActionMenu label={`Actions for ${member.name}`}>
                          <RowActionLink href={`${base}/members/${member.id}`} icon="eye">
                            {canManageAssignments ? "View / manage positions" : "View member"}
                          </RowActionLink>
                          {canManage ? (
                            <RowActionLink href={`${base}/members/${member.id}#account-status`} icon="pencil">Edit status</RowActionLink>
                          ) : null}
                          {canDelete ? (
                            <>
                              <RowActionSeparator />
                              <RowActionLink href={`${base}/members/${member.id}#delete-member`} icon="trash" tone="danger">Delete member</RowActionLink>
                            </>
                          ) : null}
                        </RowActionMenu>
                      </td>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar name={member.name} src={member.photoFileId ? `/api/members/${member.id}/photo` : null} size="xs" />
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-2">
                              <Link href={`${base}/members/${member.id}`} className="truncate font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">{member.name}</Link>
                              <StatusBadge status={member.status} />
                            </div>
                            {contact ? (
                              <div className="mt-0.5 flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] text-[var(--app-text-subtle)]">
                                <span className="max-w-[15rem] truncate" title={member.email}>{member.email}</span>
                                {phone ? <a href={phoneHref(phone)} className="font-medium text-[var(--app-link)] hover:underline">{phone}</a> : <span>Phone not provided</span>}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[220px]"><PositionBadges positions={memberPositions(member)} /></td>
                      <td className="text-[var(--app-text-secondary)]">{member.campus?.key ?? "—"}</td>
                      <td className="max-w-[150px] truncate text-[11px] text-[var(--app-text-muted)]">{families.join(", ") || "—"}</td>
                      <td className="max-w-[160px] truncate text-[11px] text-[var(--app-text-muted)]">{units.join(", ") || "—"}</td>
                      <td><AttendanceKpi kpi={attendance.get(member.id) ?? EMPTY_ATTENDANCE_KPI} compact /></td>
                      <td className="text-[var(--app-text-secondary)]">{member.academicLevel ? `${member.academicLevel}L` : "—"}</td>
                      <td className="max-w-[150px] truncate text-[var(--app-text-secondary)]">{member.department ?? "—"}</td>
                    </ClickableTableRow>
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
