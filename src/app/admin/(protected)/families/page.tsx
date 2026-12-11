import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { getWorkspaceActor } from "@/lib/auth/workspace";
import { getCampusPrisma } from "@/lib/db/client";
import { campusOwners } from "@/lib/db/campus-owner";
import { EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { deleteFamilyAction } from "@/app/admin/actions";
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
const SORT_FIELDS = new Set(["name", "level", "members", "applications", "campus"]);

export default async function AdminFamiliesPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; q?: string; sort?: string; dir?: string; page?: string; error?: string; deleted?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const { campus: campusKey, q, sort, dir, page: pageParam, error, deleted } = await searchParams;
  if (!hasPermissionAssignment(actor, ["families:manage", "families:membership.decide", "families:head.assign"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have forum administration access.</p>;
  }

  const system = can(actor, "system:manage", {});
  const canDelete = system;
  const campusIds = campusIdsFor(actor, ["families:manage", "families:membership.decide", "families:head.assign"]);
  const familyIds = familyIdsFor(actor, ["families:manage", "families:membership.decide", "families:head.assign"]);
  const campusContext = await resolveCampusContext(actor, ["families:manage", "families:membership.decide", "families:head.assign"], campusKey);
  const globalDirectory = Boolean(actor.isSuperAdmin && !campusKey && !actor.workspaceBase?.includes("/campus"));
  const selectedCampus = globalDirectory ? null : campusContext.selected;
  const search = q?.trim() ?? "";
  const sortBy = SORT_FIELDS.has(sort ?? "") ? (sort as "name" | "level" | "members" | "applications" | "campus") : "name";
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

  const searchWhere: Prisma.CampusFamilyWhereInput | null = search
    ? {
        OR: [
          { identity: { name: { contains: search, mode: "insensitive" as const } } },
          { headTerms: { some: { endedAt: null, user: { name: { contains: search, mode: "insensitive" as const } } } } },
        ],
      }
    : null;
  const scopeWhere: Prisma.CampusFamilyWhereInput | null = system
    ? null
    : {
        OR: [
          ...(familyIds.length ? [{ id: { in: familyIds } }] : []),
          ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
        ],
      };

  const results = await Promise.all(owners.map(async (owner) => {
    const where: Prisma.CampusFamilyWhereInput = {
      isActive: true,
      campusId: owner.campusId,
      ...(searchWhere || scopeWhere
        ? { AND: [searchWhere, scopeWhere].filter((item): item is Prisma.CampusFamilyWhereInput => item !== null) }
        : {}),
    };
    const [rows, total] = await Promise.all([
      owner.db.campusFamily.findMany({
        where,
        include: {
          campus: true,
          identity: true,
          headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
          _count: {
            select: {
              memberships: { where: { status: "ACTIVE" } },
              applications: true,
            },
          },
        },
        orderBy: [{ academicLevel: "asc" }, { identity: { name: "asc" } }],
        ...(globalDirectory ? {} : { skip: (page - 1) * PAGE_SIZE, take: PAGE_SIZE }),
      }),
      owner.db.campusFamily.count({ where }),
    ]);
    return { rows: rows.map((row) => ({ ...row, campusKey: owner.key })), total };
  }));

  const seen = new Set<string>();
  const allFamilies = results
    .flatMap((result) => result.rows)
    .filter((family) => {
      const key = `${family.campusKey}:${family.id}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .sort((a, b) => {
      const factor = sortDir === "desc" ? -1 : 1;
      let comparison = 0;
      if (sortBy === "level") comparison = Number(a.academicLevel) - Number(b.academicLevel);
      else if (sortBy === "members") comparison = a._count.memberships - b._count.memberships;
      else if (sortBy === "applications") comparison = a._count.applications - b._count.applications;
      else if (sortBy === "campus") comparison = a.campusKey.localeCompare(b.campusKey);
      else comparison = a.identity.name.localeCompare(b.identity.name);
      if (comparison === 0) comparison = a.campusKey.localeCompare(b.campusKey) || a.identity.name.localeCompare(b.identity.name);
      return comparison * factor;
    });
  const families = globalDirectory
    ? allFamilies.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE)
    : allFamilies;
  const total = results.reduce((sum, result) => sum + result.total, 0);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const query = {
    campus: selectedCampus?.key.toLowerCase(),
    q: search || undefined,
    sort: sortBy === "name" && sortDir === "asc" ? undefined : sortBy,
    dir: sortBy === "name" && sortDir === "asc" ? undefined : sortDir,
  };
  const pageHref = (target: number) => filterHref(`${base}/families`, query, { page: String(target) });

  return (
    <div className="space-y-4">
      <PageHeader
        eyebrow="People"
        title={globalDirectory ? "Global forums" : "Forums"}
        description={`${total} active campus forum ${total === 1 ? "record" : "records"} in your scope. A forum keeps its identity when its level advances.`}
        actions={<ExportLinks type="families" params={{ campus: selectedCampus?.id }} />}
      />
      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/families`}
        params={{ q: search || undefined, sort: query.sort, dir: query.dir }}
        canSwitch={campusContext.canSwitch || globalDirectory}
        includeAll={actor.isSuperAdmin}
      />
      {error ? <Notice tone="error">{error === "HAS_DEPENDENCIES" ? "This forum still has programs, announcements or files. Remove those first, or deactivate it instead." : error === "FORBIDDEN" ? "Only the Super Administrator can permanently delete a forum." : `That forum could not be deleted (${error}).`}</Notice> : null}
      {deleted ? <Notice tone="success">Forum deleted.</Notice> : null}

      <FilterBar action={`${base}/families`}>
        {selectedCampus ? <input type="hidden" name="campus" value={selectedCampus.key.toLowerCase()} /> : null}
        <FilterSearch defaultValue={search} placeholder="Search forum or head" label="Search forums by name or forum head" />
        <FilterSelect name="sort" label="Sort forums" defaultValue={sortBy}>
          <option value="name">Forum name</option>
          <option value="level">Academic level</option>
          <option value="members">Active members</option>
          <option value="applications">Applications</option>
          <option value="campus">Campus</option>
        </FilterSelect>
        <FilterSelect name="dir" label="Sort direction" defaultValue={sortDir}>
          <option value="asc">Ascending</option>
          <option value="desc">Descending</option>
        </FilterSelect>
        <FilterSubmit />
        <FilterResultCount count={total} noun="forums" />
      </FilterBar>
      <FilterChips
        items={search ? [{ key: "q", label: `Search: ${search}`, href: filterHref(`${base}/families`, query, { q: undefined, page: undefined }) }] : []}
        clearHref={`${base}/families${selectedCampus ? `?campus=${selectedCampus.key.toLowerCase()}` : ""}`}
      />

      {families.length === 0 ? <EmptyState message="No forums in this campus context." /> : (
        <div className="app-panel overflow-hidden">
          <div className="app-table-wrap">
            <table className="app-table min-w-[900px]">
              <thead><tr><th>Forum</th><th>Campus</th><th>Level</th><th>Forum Head</th><th>Active members</th><th>Applications</th>  <th className="app-action-col"><span className="sr-only">Actions</span></th>
                </tr></thead>
              <tbody>
                {families.map((family) => {
                  const familyHref = adminCampusSectionPath(actor, family.campusKey, `/families/${family.id}`);
                  return (
                  <ClickableTableRow key={`${family.campusKey}:${family.id}`} href={familyHref}>

                    <td className="font-semibold text-[var(--app-text)]"><Link href={familyHref} className="hover:text-[var(--app-link)]">{family.identity.name}</Link>{family.identity.isPlaceholder ? <span className="ml-2 text-[10px] text-[var(--app-text-subtle)]">Name pending</span> : null}</td>
                    <td>{family.campus.key}</td>
                    <td>{family.academicLevel}L</td>
                    <td>{family.headTerms[0]?.user.name ?? "Vacant"}{family.academicLevel === "500" && family.headTerms[0] ? <span className="ml-1 text-[10px] font-semibold text-[var(--app-brand-text)]">FYB Cord</span> : null}</td>
                    <td>{family._count.memberships}</td>
                    <td>{family._count.applications}</td>
                  <td className="app-action-cell">
                      <RowActionMenu label={`Actions for ${family.identity.name} ${family.campus.key}`}>
                        <RowActionLink href={familyHref} icon="families">Manage forum</RowActionLink>
                        {canDelete ? (
                          <>
                            <RowActionSeparator />
                            <form action={deleteFamilyAction} data-row-menu-keep-open>
                              <input type="hidden" name="familyId" value={family.id} />
                              <input type="hidden" name="campusKey" value={family.campusKey} />
                              <ConfirmSubmit
                                label="Delete forum permanently"
                                pendingLabel="Deleting…"
                                confirmLabel="Delete permanently"
                                title="Delete this forum permanently?"
                                description={`“${family.identity.name}” will be removed if it has no linked programs, announcements or files. Deactivate it instead to keep its history.`}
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
            <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--app-border)] px-3 py-2.5" aria-label="Forum pages">
              <p className="text-[11px] text-[var(--app-text-muted)]">Page {page} of {totalPages} · showing {families.length} of {total}</p>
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
