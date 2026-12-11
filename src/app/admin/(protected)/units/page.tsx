import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getCampusPrisma } from "@/lib/db/client";
import { campusOwners } from "@/lib/db/campus-owner";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, campusIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { deleteUnitAction } from "@/app/admin/actions";
import { RowActionLink, RowActionMenu, RowActionSeparator } from "@/components/RowActionMenu";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { ClickableTableRow } from "@/components/tables/ClickableTableRow";
import { CampusTabs } from "@/components/app/CampusTabs";
import { FilterBar, FilterChips, FilterResultCount, FilterSearch, FilterSelect, FilterSubmit } from "@/components/app/FilterBar";
import { filterHref } from "@/lib/filters";
import { adminCampusSectionPath } from "@/lib/routes";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import type { CampusKey } from "@/lib/db/campus-constants";

const PAGE_SIZE = 25;
const SORT_FIELDS = new Set(["name", "members", "applications", "campus"]);

export default async function AdminUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; q?: string; sort?: string; dir?: string; page?: string; error?: string; deleted?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { campus: campusKey, q, sort, dir, page: pageParam, error, deleted } = await searchParams;
  if (!hasPermissionAssignment(actor, ["units:manage", "units:membership.decide"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have unit administration access.</p>;
  }

  const system = can(actor, "system:manage", {});
  const canDelete = system;
  const campusIds = campusIdsFor(actor, ["units:manage", "units:membership.decide"]);
  const unitIds = unitIdsFor(actor, ["units:manage", "units:membership.decide"]);
  const campusContext = await resolveCampusContext(actor, ["units:manage", "units:membership.decide"], campusKey);
  const globalDirectory = Boolean(actor.isSuperAdmin && !campusKey && !actor.workspaceBase?.includes("/campus"));
  const selectedCampus = globalDirectory ? null : campusContext.selected;
  const search = q?.trim() ?? "";
  const sortBy = SORT_FIELDS.has(sort ?? "") ? (sort as "name" | "members" | "applications" | "campus") : "name";
  const sortDir = dir === "desc" ? "desc" : "asc";
  const page = Math.max(1, Number(pageParam) || 1);

  const owners = globalDirectory
    ? await campusOwners()
    : selectedCampus
      ? [{
          key: selectedCampus.key as CampusKey,
          db: getCampusPrisma(selectedCampus.key),
          campusId: selectedCampus.id,
          campusName: selectedCampus.name,
        }]
      : [];

  const searchWhere: Prisma.UnitWhereInput | null = search
    ? {
        OR: [
          { name: { contains: search, mode: "insensitive" } },
          { alias: { contains: search, mode: "insensitive" } },
          { headDesignation: { contains: search, mode: "insensitive" } },
          { memberships: { some: { role: "HEAD", status: "ACTIVE", user: { name: { contains: search, mode: "insensitive" } } } } },
        ],
      }
    : null;
  const scopeWhere: Prisma.UnitWhereInput | null = system
    ? null
    : {
        OR: [
          ...(unitIds.length ? [{ id: { in: unitIds } }] : []),
          ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
        ],
      };

  const results = await Promise.all(owners.map(async (owner) => {
    const where: Prisma.UnitWhereInput = {
      isActive: true,
      campusId: owner.campusId,
      ...(searchWhere || scopeWhere
        ? { AND: [searchWhere, scopeWhere].filter((item): item is Prisma.UnitWhereInput => item !== null) }
        : {}),
    };
    const [rows, total] = await Promise.all([
      owner.db.unit.findMany({
        where,
        include: {
          campus: true,
          memberships: { where: { role: "HEAD", status: "ACTIVE" }, include: { user: { select: { name: true } } } },
          _count: {
            select: {
              memberships: { where: { status: "ACTIVE" } },
              applications: true,
            },
          },
        },
        orderBy: [{ name: "asc" }],
        ...(globalDirectory ? {} : { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
      }),
      owner.db.unit.count({ where }),
    ]);
    return { rows: rows.map((row) => ({ ...row, campusKey: owner.key })), total };
  }));

  const seen = new Set<string>();
  const allUnits = results
    .flatMap((result) => result.rows)
    .filter((unit) => {
      const key = `${unit.campusKey}:${unit.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => {
      const factor = sortDir === "desc" ? -1 : 1;
      let comparison = 0;
      if (sortBy === "members") comparison = a._count.memberships - b._count.memberships;
      else if (sortBy === "applications") comparison = a._count.applications - b._count.applications;
      else if (sortBy === "campus") comparison = a.campusKey.localeCompare(b.campusKey);
      else comparison = a.name.localeCompare(b.name);
      if (comparison === 0) comparison = a.campusKey.localeCompare(b.campusKey) || a.name.localeCompare(b.name);
      return comparison * factor;
    });
  const units = globalDirectory
    ? allUnits.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : allUnits;
  const total = results.reduce((sum, result) => sum + result.total, 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const query = {
    campus: selectedCampus?.key.toLowerCase(),
    q: search || undefined,
    sort: sortBy === "name" && sortDir === "asc" ? undefined : sortBy,
    dir: sortBy === "name" && sortDir === "asc" ? undefined : sortDir,
  };
  const pageHref = (target: number) => filterHref(`${base}/units`, query, { page: String(target) });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="People"
        title={globalDirectory ? "Global units" : "Units"}
        description={`${total} active campus unit ${total === 1 ? "record" : "records"} in your scope. Each unit has a Unit Head and a campus-specific membership.`}
        actions={<ExportLinks type="units" params={{ campus: selectedCampus?.id }} />}
      />
      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/units`}
        params={{ q: search || undefined, sort: query.sort, dir: query.dir }}
        canSwitch={campusContext.canSwitch || globalDirectory}
        includeAll={actor.isSuperAdmin}
      />
      {error ? <Notice tone="error">{error === "HAS_DEPENDENCIES" ? "This unit still has programs, announcements, service requests or files. Remove those first, or deactivate it instead." : error === "FORBIDDEN" ? "Only the Super Administrator can permanently delete a unit." : `That unit could not be deleted (${error}).`}</Notice> : null}
      {deleted ? <Notice tone="success">Unit deleted.</Notice> : null}

      <FilterBar action={`${base}/units`}>
        {selectedCampus ? <input type="hidden" name="campus" value={selectedCampus.key.toLowerCase()} /> : null}
        <FilterSearch defaultValue={search} placeholder="Search unit, head or designation" label="Search units by name, head or designation" />
        <FilterSelect name="sort" label="Sort units" defaultValue={sortBy}>
          <option value="name">Unit name</option>
          <option value="members">Active members</option>
          <option value="applications">Applications</option>
          <option value="campus">Campus</option>
        </FilterSelect>
        <FilterSelect name="dir" label="Sort direction" defaultValue={sortDir}>
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </FilterSelect>
        <FilterSubmit />
        <FilterResultCount count={total} noun="units" />
      </FilterBar>
      <FilterChips
        items={search ? [{ key: "q", label: `Search: ${search}`, href: filterHref(`${base}/units`, query, { q: undefined, page: undefined }) }] : []}
        clearHref={`${base}/units${selectedCampus ? `?campus=${selectedCampus.key.toLowerCase()}` : ""}`}
      />

      {units.length === 0 ? <EmptyState message="No units in this campus context." /> : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[900px]">
              <thead><tr><th>Unit</th><th>Campus</th><th>Head designation</th><th>Unit Head</th><th>Active members</th><th>Applications</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
              <tbody>
                {units.map((unit) => {
                  const unitHref = adminCampusSectionPath(actor, unit.campusKey, `/units/${unit.id}`);
                  return (
                  <ClickableTableRow key={`${unit.campusKey}:${unit.id}`} href={unitHref}>

                    <td className="font-semibold text-[var(--app-text)]"><Link href={unitHref} className="hover:text-[var(--app-link)]">{unit.name}</Link>{unit.alias ? <span className="ml-2 text-[10px] text-[var(--app-text-subtle)]">{unit.alias}</span> : null}</td>
                    <td>{unit.campus.key}</td>
                    <td>{unit.headDesignation}</td>
                    <td>{unit.memberships[0]?.user.name ?? "Vacant"}</td>
                    <td>{unit._count.memberships}</td>
                    <td>{unit._count.applications}</td>
                  <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${unit.name} ${unit.campus.key}`}>
                        <RowActionLink href={unitHref} icon="units">Manage unit</RowActionLink>
                        {canDelete ? (
                          <>
                            <RowActionSeparator />
                            <form action={deleteUnitAction} data-row-menu-keep-open>
                              <input type="hidden" name="unitId" value={unit.id} />
                              <input type="hidden" name="campusKey" value={unit.campusKey} />
                              <ConfirmSubmit
                                label="Delete unit permanently"
                                pendingLabel="Deleting…"
                                confirmLabel="Delete permanently"
                                title="Delete this unit permanently?"
                                description={`“${unit.name}” will be removed if it has no linked programs, announcements, service requests or files. Deactivate it instead to keep its history.`}
                                className="app-menu-item app-menu-danger w-full justify-start"
                                icon="trash"
                              />
                            </form>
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
            <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] px-3 py-2.5" aria-label="Unit pages">
              <p className="text-[11px] text-[var(--app-text-muted)]">Page {page} of {totalPages} · showing {units.length} of {total}</p>
              <div className="flex items-center gap-1.5">
                {page > 1 ? <Link href={pageHref(page - 1)} className="btn-secondary px-2.5 py-1 text-[11px]">Previous</Link> : null}
                {page < totalPages ? <Link href={pageHref(page + 1)} className="btn-secondary px-2.5 py-1 text-[11px]">Next</Link> : null}
              </div>
            </nav>
          ) : null}
        </div>
      )}
    </div>
  );
}
