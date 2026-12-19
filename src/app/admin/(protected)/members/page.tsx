import Link from "next/link";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { can, canManageAdministrativeAssignments, canReadMember, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { searchMembersDirectory, type DirectorySort } from "@/modules/members/member.service";
import { prisma } from "@/lib/db/client";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { MemberAvatar } from "@/components/MemberAvatar";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { AttendanceKpi } from "@/components/members/AttendanceKpi";
import { EMPTY_ATTENDANCE_KPI } from "@/modules/attendance/attendance-kpi.service";
import { PendingButton } from "@/components/PendingButton";
import { RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { CampusTabs } from "@/components/app/CampusTabs";
import { FilterBar, FilterChips, FilterPopover, FilterResultCount, FilterSearch, FilterSelect } from "@/components/app/FilterBar";
import { PositionBadges } from "@/components/app/PositionBadges";
import { filterHref } from "@/lib/filters";
import { adminCampusSectionPath } from "@/lib/routes";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { memberPositions } from "@/modules/members/member-positions";
import { isValidContactPhone, phoneHref } from "@/modules/leadership/leadership.rules";
import { BulkActionBar } from "@/components/app/BulkActionBar";
import { SelectAllCheckbox } from "@/components/SelectAllCheckbox";
import { bulkMemberStatusAction } from "@/app/admin/actions";
import { CrudDialogTrigger } from "@/components/crud/CrudDialogTrigger";

const MEMBER_PERMISSIONS = ["members:read", "members:read.contact", "members:read.brothers", "members:read.sisters"] as const;

function SortHeader({
  label,
  field,
  sortBy,
  sortDir,
  href,
}: {
  label: string;
  field: DirectorySort;
  sortBy: DirectorySort;
  sortDir: "asc" | "desc";
  href: (overrides: { sort?: string; dir?: string }) => string;
}) {
  const active = sortBy === field;
  const nextDir = active && sortDir === "asc" ? "desc" : "asc";
  return (
    <th aria-sort={active ? (sortDir === "asc" ? "ascending" : "descending") : "none"}>
      <Link href={href({ sort: field, dir: nextDir })} className="inline-flex items-center gap-1 hover:text-[var(--app-text)]">
        {label}
        <span aria-hidden className={active ? "text-[var(--app-link)]" : "text-[var(--app-text-subtle)]"}>
          {active ? (sortDir === "asc" ? "↑" : "↓") : "↕"}
        </span>
      </Link>
    </th>
  );
}

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    campus?: string;
    level?: string;
    unit?: string;
    family?: string;
    position?: string;
    status?: string;
    department?: string;
    sort?: string;
    dir?: string;
    page?: string;
    updated?: string;
    deleted?: string;
    cleanup?: string;
    error?: string;
    bulk?: string;
    bulkFailed?: string;
  }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  if (!hasPermissionAssignment(actor, [...MEMBER_PERMISSIONS])) {
    return <Notice tone="error">You do not have member directory access.</Notice>;
  }
  const { q, campus, level, unit, family, position, status, department, sort, dir, page: pageParam, deleted, cleanup, error, bulk, bulkFailed } = await searchParams;
  const canDelete = can(actor, "system:manage", {});
  const canBulkManage = hasPermissionAssignment(actor, ["members:manage", "members:manage.brothers", "members:manage.sisters"]);
  const campusContext = await resolveCampusContext(actor, [...MEMBER_PERMISSIONS], campus);
  const globalDirectory = Boolean(actor.isSuperAdmin && !campus && !actor.workspaceBase?.includes("/campus"));
  const selectedCampus = globalDirectory ? null : campusContext.selected;
  const scopedUnitIds = unitIdsFor(actor, [...MEMBER_PERMISSIONS]);
  const scopedFamilyIds = familyIdsFor(actor, [...MEMBER_PERMISSIONS]);
  const sortBy = (sort as DirectorySort | undefined) ?? "name";
  const sortDir = dir === "desc" ? "desc" : "asc";

  const [directory, unitRows, familyRows] = await Promise.all([
    searchMembersDirectory(actor, {
      campusKey: selectedCampus?.key,
      search: q,
      unitId: unit,
      familyId: family,
      academicLevel: level,
      position,
      status,
      department,
      sortBy,
      sortDir,
      page: Number(pageParam) || 1,
    }),
    prisma.unit.findMany({
      where: {
        isActive: true,
        ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
        ...(scopedUnitIds.length && !actor.isSuperAdmin ? { id: { in: scopedUnitIds } } : {}),
      },
      select: { id: true, name: true, campus: { select: { key: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.campusFamily.findMany({
      where: {
        isActive: true,
        ...(selectedCampus ? { campusId: selectedCampus.id } : {}),
        ...(scopedFamilyIds.length && !actor.isSuperAdmin ? { id: { in: scopedFamilyIds } } : {}),
      },
      select: { id: true, academicLevel: true, identity: { select: { name: true } }, campus: { select: { key: true } } },
      orderBy: { academicLevel: "asc" },
    }),
  ]);

  const members = directory.members;
  const attendance = directory.attendance;
  const filterUnits = unitRows.map((row) => ({ ...row, campusKey: row.campus.key }));
  const filterFamilies = familyRows.map((row) => ({ ...row, campusKey: row.campus.key }));

  function canManageMember(member: (typeof members)[number]) {
    return (
      can(actor, "members:manage", { campusId: member.campusId }) ||
      (member.gender === "MALE" && can(actor, "members:manage.brothers", { campusId: member.campusId, subjectGender: "MALE" })) ||
      (member.gender === "FEMALE" && can(actor, "members:manage.sisters", { campusId: member.campusId, subjectGender: "FEMALE" }))
    );
  }

  const query = {
    q,
    campus: selectedCampus?.key.toLowerCase(),
    level,
    unit,
    family,
    position,
    status,
    department,
    sort: sortBy === "name" && sortDir === "asc" ? undefined : sortBy,
    dir: sortBy === "name" && sortDir === "asc" ? undefined : sortDir,
  };
  const sortHref = (overrides: { sort?: string; dir?: string }) =>
    filterHref(`${base}/members`, { ...query, page: undefined }, { ...overrides, page: undefined });
  const pageHref = (target: number) => filterHref(`${base}/members`, query, { page: String(target) });
  const totalPages = Math.max(1, Math.ceil(directory.total / directory.pageSize));

  const activeFilters = [
    q ? { key: "q", label: `Search: ${q}`, href: filterHref(`${base}/members`, query, { q: undefined }) } : null,
    level ? { key: "level", label: `${level}L`, href: filterHref(`${base}/members`, query, { level: undefined }) } : null,
    family ? { key: "family", label: filterFamilies.find((item) => item.id === family)?.identity.name ?? "Forum", href: filterHref(`${base}/members`, query, { family: undefined }) } : null,
    unit ? { key: "unit", label: filterUnits.find((item) => item.id === unit)?.name ?? "Unit", href: filterHref(`${base}/members`, query, { unit: undefined }) } : null,
    position ? { key: "position", label: `Position: ${position}`, href: filterHref(`${base}/members`, query, { position: undefined }) } : null,
    status ? { key: "status", label: `Status: ${status}`, href: filterHref(`${base}/members`, query, { status: undefined }) } : null,
    department ? { key: "department", label: `Dept: ${department}`, href: filterHref(`${base}/members`, query, { department: undefined }) } : null,
  ].filter((item): item is { key: string; label: string; href: string } => Boolean(item));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="People"
        title={globalDirectory ? "Global member directory" : "Members"}
        description="Contact details require a separate permission."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <ExportLinks type="members" params={{ q, campus: selectedCampus?.id, unit, family, level }} />
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">
              {directory.total} {directory.total === 1 ? "member" : "members"}
            </span>
          </div>
        }
      />
      {error ? <Notice tone="error">Action failed ({error}).</Notice> : null}
      {bulk !== undefined ? (
        <Notice tone={Number(bulkFailed) > 0 ? "warning" : "success"}>
          {bulk} member{bulk === "1" ? "" : "s"} updated{Number(bulkFailed) > 0 ? `; ${bulkFailed} could not be changed because of permissions or record state.` : "."}
        </Notice>
      ) : null}
      {cleanup ? (
        <Notice tone="warning">Member account deleted, but Cloudinary cleanup is still pending. A durable retry job is queued; Super Administrators can retry it in Cleanup &amp; health.</Notice>
      ) : deleted ? (
        <Notice tone="success">Member account permanently deleted. Personal file cleanup completed.</Notice>
      ) : null}
      {directory.unavailableCampuses.length > 0 ? (
        <Notice tone="warning">
          {directory.unavailableCampuses.join(" and ")} campus data could not be loaded. Results are incomplete; try again or contact the Super Administrator.
        </Notice>
      ) : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/members`}
        params={{ q, level, unit, family, position, status, department, sort: query.sort, dir: query.dir }}
        canSwitch={campusContext.canSwitch || globalDirectory}
        includeAll={actor.isSuperAdmin}
      />

      <FilterBar action={`${base}/members`}>
        <FilterSearch defaultValue={q} placeholder="Search name, email or official position" label="Search members by name, email or official position" />
        <FilterSelect name="level" label="Academic level" defaultValue={level ?? ""}>
          <option value="">All levels</option>
          {["100", "200", "300", "400", "500"].map((item) => <option key={item} value={item}>{item}L</option>)}
        </FilterSelect>
        <FilterPopover
          label="More filters"
          activeCount={[unit, family, position, status, department, query.sort].filter(Boolean).length}
          clearHref={filterHref(`${base}/members`, query, { family: undefined, unit: undefined, position: undefined, status: undefined, department: undefined, sort: undefined, dir: undefined, page: undefined })}
        >
          {filterFamilies.length > 0 ? (
            <label className="field-label text-xs">
              Forum
              <select name="family" defaultValue={family ?? ""} className="field mt-1">
                <option value="">All forums</option>
                {filterFamilies.map((item) => (
                  <option key={`${item.campusKey}-${item.id}`} value={item.id}>
                    {globalDirectory ? `${item.campusKey} · ` : ""}{item.identity.name} ({item.academicLevel}L)
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          {filterUnits.length > 0 ? (
            <label className="field-label text-xs">
              Unit
              <select name="unit" defaultValue={unit ?? ""} className="field mt-1">
                <option value="">All units</option>
                {filterUnits.map((item) => (
                  <option key={`${item.campusKey}-${item.id}`} value={item.id}>
                    {globalDirectory ? `${item.campusKey} · ` : ""}{item.name}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
          <label className="field-label text-xs">
            Position
            <input name="position" defaultValue={position ?? ""} placeholder="e.g. President, Choir" className="field mt-1" />
          </label>
          <label className="field-label text-xs">
            Status
            <select name="status" defaultValue={status ?? ""} className="field mt-1">
              <option value="">All statuses</option>
              {["ACTIVE", "GRADUATED", "SUSPENDED", "DEACTIVATED"].map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </label>
          <label className="field-label text-xs">
            Department
            <input name="department" defaultValue={department ?? ""} placeholder="Filter department" className="field mt-1" />
          </label>
          <label className="field-label text-xs">
            Sort
            <select name="sort" defaultValue={query.sort ?? "name"} className="field mt-1">
              <option value="name">Name</option>
              <option value="campus">Campus</option>
              <option value="level">Level</option>
              <option value="department">Department</option>
              <option value="position">Position</option>
              <option value="family">Forum</option>
              <option value="unit">Unit</option>
              <option value="attendance">Attendance</option>
              <option value="joined">Recently joined</option>
            </select>
          </label>
          <label className="field-label text-xs">
            Direction
            <select name="dir" defaultValue={sortDir} className="field mt-1">
              <option value="asc">Ascending</option>
              <option value="desc">Descending</option>
            </select>
          </label>
        </FilterPopover>
        <PendingButton label="Apply" pendingLabel="Applying…" variant="secondary" className="app-filter-trigger" />
        <FilterResultCount count={directory.total} noun="members" />
      </FilterBar>

      <FilterChips items={activeFilters} clearHref={filterHref(`${base}/members`, { campus: selectedCampus?.key.toLowerCase() })} />

      {canBulkManage ? (
        <BulkActionBar
          formId="members-bulk-form"
          selectedName="memberId"
          action={bulkMemberStatusAction}
          noun="members"
          returnTo={filterHref(`${base}/members`, query)}
          actions={[
            { label: "Activate", value: "ACTIVE", icon: "check" },
            { label: "Suspend", value: "SUSPENDED", confirmTitle: "Suspend selected members?", confirmDescription: "Selected members will lose access until an administrator reactivates them." },
            { label: "Deactivate", value: "DEACTIVATED", tone: "danger", confirmTitle: "Deactivate selected members?", confirmDescription: "Selected members will be removed from active directories. Historical records are kept." },
          ]}
        />
      ) : null}

      {!selectedCampus && !globalDirectory ? (
        <EmptyState message="No campus is available in your administrative scope." />
      ) : members.length === 0 ? (
        <EmptyState message="No member records match these filters." />
      ) : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[1500px]">
              <thead>
                <tr>
                  {canBulkManage ? <th className="w-8"><SelectAllCheckbox name="memberId" label="Select all members on this page" /></th> : null}
                  <SortHeader label="Member" field="name" sortBy={sortBy} sortDir={sortDir} href={sortHref} />
                  <th>Email</th>
                  <th>Phone number</th>
                  <SortHeader label="Position" field="position" sortBy={sortBy} sortDir={sortDir} href={sortHref} />
                  <SortHeader label="Campus" field="campus" sortBy={sortBy} sortDir={sortDir} href={sortHref} />
                  <SortHeader label="Forum" field="family" sortBy={sortBy} sortDir={sortDir} href={sortHref} />
                  <SortHeader label="Unit" field="unit" sortBy={sortBy} sortDir={sortDir} href={sortHref} />
                  <SortHeader label="Attendance" field="attendance" sortBy={sortBy} sortDir={sortDir} href={sortHref} />
                  <SortHeader label="Level" field="level" sortBy={sortBy} sortDir={sortDir} href={sortHref} />
                  <SortHeader label="Department" field="department" sortBy={sortBy} sortDir={sortDir} href={sortHref} />
                  <th className="app-action-col"><span className="sr-only">Actions</span></th>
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
                  const memberHref = adminCampusSectionPath(actor, member.campusKey, `/members/${member.id}`);
                  return (
                    <ClickableTableRow key={`${member.campusKey}:${member.id}`} href={memberHref}>
                      {canBulkManage ? (
                        <td className="w-8">
                          <input
                            type="checkbox"
                            form="members-bulk-form"
                            name="memberId"
                            value={`${member.campusKey}:${member.id}`}
                            aria-label={`Select ${member.name}`}
                            className="h-4 w-4"
                          />
                        </td>
                      ) : null}

                      <td>
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar name={member.name} src={member.photoFileId ? `/api/members/${member.id}/photo` : null} size="xs" />
                          <div className="min-w-0">
                            <div className="flex min-w-0 items-center gap-2">
                              <Link href={memberHref} className="truncate font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">{member.name}</Link>
                              <StatusBadge status={member.status} />
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="max-w-[18rem]">
                        <span className="block truncate text-xs text-[var(--app-text-secondary)]" title={contact ? member.email : undefined}>
                          {contact ? member.email : "Restricted"}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-xs">
                        {contact ? (
                          phone ? <a href={phoneHref(phone)} className="font-medium text-[var(--app-link)] hover:underline">{phone}</a> : <span className="text-[var(--app-text-subtle)]">—</span>
                        ) : (
                          <span className="text-[var(--app-text-subtle)]">Restricted</span>
                        )}
                      </td>
                      <td className="max-w-[220px]"><PositionBadges positions={memberPositions(member)} /></td>
                      <td className="text-[var(--app-text-secondary)]">{member.campus?.key ?? "—"}</td>
                      <td className="max-w-[150px] truncate text-[11px] text-[var(--app-text-muted)]">{families.join(", ") || "—"}</td>
                      <td className="max-w-[160px] truncate text-[11px] text-[var(--app-text-muted)]">{units.join(", ") || "—"}</td>
                      <td><AttendanceKpi kpi={attendance.get(`${member.campusKey}:${member.id}`) ?? EMPTY_ATTENDANCE_KPI} compact /></td>
                      <td className="text-[var(--app-text-secondary)]">{member.academicLevel ? `${member.academicLevel}L` : "—"}</td>
                      <td className="max-w-[150px] truncate text-[var(--app-text-secondary)]">{member.department ?? "—"}</td>
                    <td className="app-action-cell">
                        <RowActionMenu label={`Actions for ${member.name}`}>
                          <CrudDialogTrigger
                            className="app-menu-item w-full justify-start"
                            icon="eye"
                            dialog={{
                              kind: "details",
                              title: member.name,
                              description: `${member.campus?.key ?? "Campus"} campus${member.academicLevel ? ` · ${member.academicLevel}L` : ""}`,
                              status: member.status,
                              width: "md",
                              content: (
                                <div className="space-y-4 text-xs">
                                  <dl className="grid gap-3 sm:grid-cols-2">
                                    <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Campus</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{member.campus?.key ?? "—"}</dd></div>
                                    <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Level</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{member.academicLevel ? `${member.academicLevel}L` : "—"}</dd></div>
                                    <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Department</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{member.department ?? "—"}</dd></div>
                                    <div><dt className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Status</dt><dd className="mt-0.5 text-[var(--app-text-secondary)]">{member.status.toLowerCase()}</dd></div>
                                  </dl>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Positions</p>
                                    <div className="mt-1.5"><PositionBadges positions={memberPositions(member)} /></div>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Forum</p>
                                    <p className="mt-0.5 leading-5 text-[var(--app-text-secondary)]">{families.join(", ") || "No forum membership"}</p>
                                  </div>
                                  <div>
                                    <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Units</p>
                                    <p className="mt-0.5 leading-5 text-[var(--app-text-secondary)]">{units.join(", ") || "No unit membership"}</p>
                                  </div>
                                  {contact ? (
                                    <div>
                                      <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">Contact</p>
                                      <p className="mt-0.5 break-all leading-5 text-[var(--app-text-secondary)]">{member.email}{phone ? ` · ${phone}` : ""}</p>
                                    </div>
                                  ) : null}
                                </div>
                              ),
                              footer: <Link href={memberHref} className="btn-secondary">Open full profile</Link>,
                            }}
                          >
                            Quick view
                          </CrudDialogTrigger>
                          <RowActionLink href={memberHref} icon="eye">
                            {canManageAssignments ? "View / manage positions" : "View member"}
                          </RowActionLink>
                          {canManage ? (
                            <RowActionLink href={`${memberHref}#account-status`} icon="pencil">Edit status</RowActionLink>
                          ) : null}
                          {canDelete ? (
                            <>
                              <RowActionSeparator />
                              <RowActionLink href={`${memberHref}#delete-member`} icon="trash" tone="danger">Delete member</RowActionLink>
                            </>
                          ) : null}
                        </RowActionMenu>
                      </td>
                    </ClickableTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
          {totalPages > 1 ? (
            <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] px-3 py-2.5" aria-label="Member directory pages">
              <p className="text-[11px] text-[var(--app-text-muted)]">
                Page {directory.page} of {totalPages} · showing {members.length} of {directory.total}
              </p>
              <div className="flex items-center gap-1.5">
                {directory.page > 1 ? <Link href={pageHref(directory.page - 1)} className="btn-secondary px-2.5 py-1 text-[11px]">Previous</Link> : null}
                {directory.page < totalPages ? <Link href={pageHref(directory.page + 1)} className="btn-secondary px-2.5 py-1 text-[11px]">Next</Link> : null}
              </div>
            </nav>
          ) : null}
        </div>
      )}
    </div>
  );
}
