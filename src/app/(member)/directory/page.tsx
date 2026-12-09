import Link from "next/link";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { getCurrentActor } from "@/lib/auth/server";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { FilterBar, FilterChips, FilterPopover, FilterResultCount, FilterSearch, FilterSelect } from "@/components/app/FilterBar";
import { MemberAvatar } from "@/components/MemberAvatar";
import { PositionBadges } from "@/components/app/PositionBadges";
import { ProfileCard } from "@/components/members/ProfileCard";
import { MembershipInventoryViewToggle, type InventoryView } from "@/components/members/MembershipInventoryViewToggle";
import { filterHref } from "@/lib/filters";
import { isMainHouseExecutive, memberClassifications, memberPositions } from "@/modules/members/member-positions";
import { directoryFilterOptions, listDirectoryMembers, type DirectoryClassification } from "@/modules/members/member-directory.service";
import { normalizeCampusKey } from "@/lib/db/campus-constants";
import { isValidContactPhone, phoneHref } from "@/modules/leadership/leadership.rules";

const LEVELS = ["100", "200", "300", "400", "500"];
const CLASSIFICATIONS: Array<{ key: DirectoryClassification; label: string }> = [
  { key: "CAMPUS_EXCO", label: "Campus Executives" },
  { key: "UNIT_HEAD", label: "Unit Heads" },
  { key: "UNIT_EXCO", label: "Unit Executives" },
  { key: "LEVEL_CORD", label: "Level Cords" },
  { key: "FAMILY_EXCO", label: "Family Executives" },
];

export default async function MemberDirectoryPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; campus?: string; level?: string; family?: string; unit?: string; classification?: string; page?: string; view?: string }>;
}) {
  const actor = await getCurrentActor();
  if (!actor) return null;
  const params = await searchParams;
  const view: InventoryView = params.view === "list" ? "list" : "grid";

  const allOptions = await directoryFilterOptions();
  const requestedCampus = allOptions.campuses.find((campus) => campus.key.toLowerCase() === params.campus?.toLowerCase());
  const options = await directoryFilterOptions(requestedCampus?.id);
  const family = options.families.find((item) => item.id === params.family);
  const unit = options.units.find((item) => item.id === params.unit);
  const page = Number(params.page ?? "1");
  const classification = CLASSIFICATIONS.find((item) => item.key === params.classification)?.key;
  const { members, total, pageCount, unavailableCampuses } = await listDirectoryMembers({
    q: params.q,
    campusId: requestedCampus?.id,
    campusKey: requestedCampus ? normalizeCampusKey(requestedCampus.key) ?? undefined : undefined,
    academicLevel: LEVELS.includes(params.level ?? "") ? params.level : undefined,
    familyId: family?.id,
    unitId: unit?.id,
    classification,
    page: Number.isFinite(page) ? page : 1,
  });

  const activeFilters = [
    params.q ? { key: "q", label: `Search: ${params.q}`, href: filterHref("/directory", params, { q: undefined, page: undefined }) } : null,
    requestedCampus ? { key: "campus", label: `${requestedCampus.key} Campus`, href: filterHref("/directory", params, { campus: undefined, family: undefined, unit: undefined, page: undefined }) } : null,
    params.level ? { key: "level", label: `${params.level}L`, href: filterHref("/directory", params, { level: undefined, page: undefined }) } : null,
    family ? { key: "family", label: family.identity.name, href: filterHref("/directory", params, { family: undefined, page: undefined }) } : null,
    unit ? { key: "unit", label: unit.name, href: filterHref("/directory", params, { unit: undefined, page: undefined }) } : null,
    classification ? { key: "classification", label: CLASSIFICATIONS.find((item) => item.key === classification)?.label ?? classification, href: filterHref("/directory", params, { classification: undefined, page: undefined }) } : null,
  ].filter((item): item is { key: string; label: string; href: string } => Boolean(item));

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="Community"
        title="Membership inventory"
        description="Discover active NIFES FUTMinna members across GK and Bosso. Main House executive phone numbers are public; other contact details, attendance and administrative records remain private."
        actions={<span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{total} members</span>}
      />

      <FilterBar action="/directory">
        <FilterSearch defaultValue={params.q} placeholder="Search name, position, unit, family or level" label="Search members by name, official position, leadership classification, unit, family or level" />
        <FilterSelect name="campus" label="Campus" defaultValue={requestedCampus?.key.toLowerCase() ?? ""}>
          <option value="">All campuses</option>
          {allOptions.campuses.map((campus) => <option key={campus.id} value={campus.key.toLowerCase()}>{campus.key} Campus</option>)}
        </FilterSelect>
        <FilterSelect name="level" label="Academic level" defaultValue={params.level ?? ""}>
          <option value="">All levels</option>
          {LEVELS.map((level) => <option key={level} value={level}>{level}L</option>)}
        </FilterSelect>
        <FilterPopover label="More filters" activeCount={[params.family, params.unit, classification].filter(Boolean).length}>
          <label className="field-label text-xs">
            Forum
            <select name="family" defaultValue={family?.id ?? ""} className="field mt-1">
              <option value="">All forums</option>
              {options.families.map((item) => (
                <option key={item.id} value={item.id}>{item.identity.name} ({item.academicLevel}L{requestedCampus && item.campus.key !== requestedCampus.key ? ` · ${item.campus.key}` : ""})</option>
              ))}
            </select>
          </label>
          <label className="field-label text-xs">
            Leadership classification
            <select name="classification" defaultValue={classification ?? ""} className="field mt-1">
              <option value="">All classifications</option>
              {CLASSIFICATIONS.map((item) => (
                <option key={item.key} value={item.key}>{item.label}</option>
              ))}
            </select>
          </label>
          <label className="field-label text-xs">
            Unit
            <select name="unit" defaultValue={unit?.id ?? ""} className="field mt-1">
              <option value="">All units</option>
              {options.units.map((item) => (
                <option key={item.id} value={item.id}>{item.name}{requestedCampus && item.campus.key !== requestedCampus.key ? ` · ${item.campus.key}` : ""}</option>
              ))}
            </select>
          </label>
        </FilterPopover>
        <FilterResultCount count={total} noun="members" />
      </FilterBar>

      {unavailableCampuses.length > 0 ? (
        <Notice tone="error">
          {unavailableCampuses.join(" and ")} campus data could not be reached. Results below are incomplete.
        </Notice>
      ) : null}

      <div className="flex flex-wrap gap-1.5" aria-label="Leadership categories">
        {CLASSIFICATIONS.map((item) => (
          <Link
            key={item.key}
            href={filterHref("/directory", params, { classification: item.key, page: undefined })}
            className={`rounded-full border px-2.5 py-1 text-[11px] font-semibold transition ${
              classification === item.key
                ? "border-[var(--app-brand-solid)] bg-[var(--app-brand-solid)] text-white"
                : "border-[var(--app-border)] bg-[var(--app-surface)] text-[var(--app-text-secondary)] hover:border-[var(--app-brand-solid)]/40"
            }`}
          >
            {item.label}
          </Link>
        ))}
      </div>

      <MembershipInventoryViewToggle basePath="/directory" params={params} view={view} />
      <FilterChips items={activeFilters} clearHref="/directory" />

      {members.length === 0 ? (
        <EmptyState message="No active members match these filters." />
      ) : view === "grid" ? (
        <div data-inventory-grid="grid" className="grid grid-cols-2 gap-2.5 min-[480px]:grid-cols-3 sm:gap-3 md:grid-cols-4">
          {members.map((member) => {
            const positions = memberPositions(member);
            const classifications = memberClassifications(member);
            const executive = isMainHouseExecutive(member);
            const families = member.familyMemberships.map((membership) => `${membership.family.identity.name} (${membership.family.academicLevel}L)`);
            const units = member.unitMemberships.map((membership) => membership.unit.name);
            const description = [
              families.length ? `Forum: ${families.join(", ")}` : null,
              units.length ? `Units: ${units.join(", ")}` : null,
            ].filter(Boolean).join(" · ");
            return (
              <ProfileCard
                key={member.id}
                compact
                member={{
                  id: member.id,
                  name: member.name,
                  photoUrl: member.photoFileId ? `/api/members/${member.id}/photo` : null,
                  positions,
                  classifications,
                  campus: member.campus?.key ? `${member.campus.key} Campus` : null,
                  department: member.department,
                  academicLevel: member.academicLevel,
                  description: description || null,
                  href: `/directory/${member.id}`,
                  actionLabel: "View member",
                  personRowVariant: "directory",
                  phone: executive ? member.phone : null,
                }}
                showContact={executive}
                showPhoneText={false}
              />
            );
          })}
        </div>
      ) : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[1040px]">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Level</th>
                  <th>Forum</th>
                  <th>Unit</th>
                  <th>Position</th>
                  <th>Classification</th>
                  <th>Campus</th>
                  <th>Department</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {members.map((member) => {
                  const positions = memberPositions(member);
                  const classifications = memberClassifications(member);
                  const executive = isMainHouseExecutive(member);
                  const phone = executive && isValidContactPhone(member.phone) ? member.phone : null;
                  const families = member.familyMemberships.map((membership) => `${membership.family.identity.name} (${membership.family.academicLevel}L)`);
                  const units = member.unitMemberships.map((membership) => membership.unit.name);
                  return (
                    <ClickableTableRow key={member.id} href={`/directory/${member.id}`}>
                      <td>
                        <div className="flex items-center gap-2.5">
                          <MemberAvatar name={member.name} src={member.photoFileId ? `/api/members/${member.id}/photo` : null} size="xs" />
                          <div className="min-w-0">
                            <Link href={`/directory/${member.id}`} className="font-semibold text-[var(--app-text)] hover:text-[var(--app-link)]">{member.name}</Link>
                            {phone ? <a href={phoneHref(phone)} className="ml-2 text-[11px] font-medium text-[var(--app-link)] hover:underline">{phone}</a> : null}
                          </div>
                        </div>
                      </td>
                      <td className="text-[var(--app-text-secondary)]">{member.academicLevel ? `${member.academicLevel}L` : "—"}</td>
                      <td className="max-w-[150px] truncate text-[11px] text-[var(--app-text-muted)]">{families.join(", ") || "—"}</td>
                      <td className="max-w-[160px] truncate text-[11px] text-[var(--app-text-muted)]">{units.join(", ") || "—"}</td>
                      <td className="max-w-[220px]"><PositionBadges positions={positions} /></td>
                      <td className="max-w-[160px] text-[11px] text-[var(--app-text-muted)]">{classifications.join(", ") || "—"}</td>
                      <td className="text-[var(--app-text-secondary)]">{member.campus?.key ?? "—"}</td>
                      <td className="max-w-[150px] truncate text-[11px] text-[var(--app-text-secondary)]">{member.department ?? "—"}</td>
                      <td className="text-right"><Link href={`/directory/${member.id}`} className="text-xs font-semibold text-[var(--app-link)] hover:underline">View</Link></td>
                    </ClickableTableRow>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {pageCount > 1 ? (
        <nav className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[var(--app-border)] bg-[var(--app-surface)] px-3 py-2.5" aria-label="Directory pagination">
          <span className="text-[11px] text-[var(--app-text-muted)]">Page {Math.min(page, pageCount)} of {pageCount}</span>
          <div className="flex gap-2">
            {page > 1 ? <Link href={filterHref("/directory", params, { page: String(page - 1) })} className="btn-secondary px-3 py-1.5 text-xs">Previous</Link> : null}
            {page < pageCount ? <Link href={filterHref("/directory", params, { page: String(page + 1) })} className="btn-secondary px-3 py-1.5 text-xs">Next</Link> : null}
          </div>
        </nav>
      ) : null}
    </div>
  );
}
