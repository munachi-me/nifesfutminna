import { getAdminActor } from "@/lib/auth/admin-server";
import { EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { can, canManageAdministrativeAssignments, canReadMember, familyIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { listMembers, memberVisibility } from "@/modules/members/member.service";
import { prisma } from "@/lib/db/client";
import { setAccountStatusAction } from "@/app/admin/actions";
import Link from "next/link";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { MemberAvatar } from "@/components/MemberAvatar";

export default async function MembersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; campus?: string; level?: string; unit?: string; family?: string; view?: string; updated?: string; deleted?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  if (!hasPermissionAssignment(actor, ["members:read", "members:read.contact", "members:read.brothers", "members:read.sisters"])) {
    return <Notice tone="error">You do not have member directory access.</Notice>;
  }
  const { q, campus, level, unit, family, view, deleted, error } = await searchParams;
  const layout = view === "grid" ? "grid" : "list";
  const viewHref = (nextView: "list" | "grid") => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (campus) params.set("campus", campus);
    if (level) params.set("level", level);
    if (unit) params.set("unit", unit);
    if (family) params.set("family", family);
    params.set("view", nextView);
    return `/admin/members?${params.toString()}`;
  };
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
      ? prisma.campusFamily.findMany({ where: { id: { in: familyIdsFor(actor, ["members:read", "members:read.brothers", "members:read.sisters"]) } }, select: { id: true, identity: { select: { name: true, level: true } } }, orderBy: { identity: { level: "asc" } } })
      : Promise.resolve([]),
  ]);

  function canManageMember(member: (typeof members)[number]) {
    return (
      can(actor, "members:manage", { campusId: member.campusId }) ||
      (member.gender === "MALE" && can(actor, "members:manage.brothers", { campusId: member.campusId, subjectGender: "MALE" })) ||
      (member.gender === "FEMALE" && can(actor, "members:manage.sisters", { campusId: member.campusId, subjectGender: "FEMALE" }))
    );
  }

  function statusForm(member: (typeof members)[number], compact = false) {
    return (
      <form action={setAccountStatusAction} className={compact ? "mt-3 flex flex-wrap items-center gap-2" : "flex items-center gap-1"}>
        <input type="hidden" name="userId" value={member.id} />
        <select name="status" defaultValue={member.status} className={compact ? "rounded-lg border px-2 py-1.5 text-xs" : "rounded-md border p-1 text-xs"}>
          <option value="ACTIVE">Active</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="GRADUATED">Graduated</option>
          <option value="DEACTIVATED">Deactivated</option>
        </select>
        <input name="reason" placeholder="Reason" required className={compact ? "min-w-0 flex-1 rounded-lg border px-2 py-1.5 text-xs" : "w-24 rounded-md border p-1 text-xs"} />
        <button className="text-xs font-semibold text-[var(--app-link)] hover:underline">Save</button>
      </form>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow="People"
        title="Members"
        description="Contact details require a separate permission. Brothers and Sisters cords only see their authorized gender records."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg border border-[var(--app-border)] p-0.5" role="group" aria-label="Member view">
              <Link
                href={viewHref("list")}
                aria-pressed={layout === "list"}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${layout === "list" ? "bg-[var(--app-brand-solid)] text-white" : "text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]"}`}
              >
                List
              </Link>
              <Link
                href={viewHref("grid")}
                aria-pressed={layout === "grid"}
                className={`rounded-md px-2.5 py-1.5 text-xs font-semibold ${layout === "grid" ? "bg-[var(--app-brand-solid)] text-white" : "text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]"}`}
              >
                Grid
              </Link>
            </div>
            <ExportLinks type="members" params={{ q, campus, unit, family, level }} />
            <span className="rounded-full bg-[var(--app-surface-muted)] px-3 py-1 text-xs font-semibold text-[var(--app-text-muted)]">{members.length} shown</span>
          </div>
        }
      />
      {error ? <Notice tone="error">Action failed ({error}).</Notice> : null}
      {deleted ? <Notice tone="success">Member account permanently deleted. Personal file cleanup runs in the background.</Notice> : null}

      <form className="surface-card rounded-2xl p-4" action="/admin/members">
        <input type="hidden" name="view" value={layout} />
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-6">
          <label className="field-label sm:col-span-2">
            Search
            <input name="q" defaultValue={q ?? ""} placeholder="Name or email" className="field" />
          </label>
          <label className="field-label">
            Campus
            <select name="campus" defaultValue={campus ?? ""} className="field">
              <option value="">All permitted</option>
              {campuses.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            Level
            <select name="level" defaultValue={level ?? ""} className="field">
              <option value="">All levels</option>
              {["100", "200", "300", "400", "500"].map((item) => <option key={item} value={item}>{item}L</option>)}
            </select>
          </label>
          {filterUnits.length > 0 ? (
            <label className="field-label">
              Unit
              <select name="unit" defaultValue={unit ?? ""} className="field">
                <option value="">All units</option>
                {filterUnits.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>
          ) : null}
          {filterFamilies.length > 0 ? (
            <label className="field-label">
              Family
              <select name="family" defaultValue={family ?? ""} className="field">
                <option value="">All families</option>
                {filterFamilies.map((item) => <option key={item.id} value={item.id}>{item.identity.name} ({item.identity.level}L)</option>)}
              </select>
            </label>
          ) : null}
          <div className="flex items-end">
            <button className="btn-primary w-full">Filter</button>
          </div>
        </div>
      </form>

      {members.length === 0 ? (
        <EmptyState message="No member records match your access." />
      ) : (
        <>
          <div className={`surface-card overflow-hidden rounded-2xl ${layout === "list" ? "hidden lg:block" : "hidden"}`}>
            <div className="overflow-x-auto">
              <table className="min-w-full text-sm">
                <thead className="border-b border-[var(--app-border)] text-left text-[10px] uppercase tracking-[0.1em]">
                  <tr>
                    <th className="px-3 py-3">Name</th>
                    <th className="px-3 py-3">Campus</th>
                    <th className="px-3 py-3">Level</th>
                    <th className="px-3 py-3">Units</th>
                    <th className="px-3 py-3">Family</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Contact</th>
                    <th className="px-3 py-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--app-border)]">
                  {members.map((member) => {
                    const contact = canReadMember(actor, { ...member, unitIds: member.unitMemberships.map((m) => m.unitId), familyIds: member.familyMemberships.map((m) => m.familyId) }, can(actor, "members:read.contact", { campusId: member.campusId }));
                    const canManage = canManageMember(member);
                    const canManageAssignments = canManageAdministrativeAssignments(actor, member.campusId);
                    return (
                      <tr key={member.id}>
                        <td className="px-3 py-3">
                          <Link href={`/admin/members/${member.id}`} className="font-semibold text-[var(--app-link)] hover:underline">{member.name}</Link>
                          {contact ? <p className="mt-0.5 text-xs text-[var(--app-text-muted)]">{member.email}</p> : null}
                        </td>
                        <td className="px-3 py-3 text-[var(--app-text-secondary)]">{member.campus?.key ?? "—"}</td>
                        <td className="px-3 py-3 text-[var(--app-text-secondary)]">{member.academicLevel ?? "—"}</td>
                        <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{member.unitMemberships.map((m) => m.unit.name).join(", ") || "—"}</td>
                        <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{member.familyMemberships.map((m) => m.family.identity.name).join(", ") || "—"}</td>
                        <td className="px-3 py-3"><StatusBadge status={member.status} /></td>
                        <td className="px-3 py-3 text-xs text-[var(--app-text-muted)]">{contact ? member.phone ?? "No phone" : "Restricted"}</td>
                        <td className="px-3 py-3">
                          <Link href={`/admin/members/${member.id}`} className="mb-1 block text-xs font-semibold text-[var(--app-link)] hover:underline">
                            {canManageAssignments ? "View / manage positions" : "View member"}
                          </Link>
                          {canManage ? statusForm(member) : <span className="text-xs text-[var(--app-text-subtle)]">—</span>}
                          {canDelete ? (
                            <Link href={`/admin/members/${member.id}#delete-member`} className="mt-2 block text-[11px] font-semibold text-red-600 hover:underline">
                              Delete member
                            </Link>
                          ) : null}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <div className={`grid gap-3 sm:grid-cols-2 ${layout === "list" ? "lg:hidden" : ""}`}>
            {members.map((member) => {
              const contact = canReadMember(actor, { ...member, unitIds: member.unitMemberships.map((m) => m.unitId), familyIds: member.familyMemberships.map((m) => m.familyId) }, can(actor, "members:read.contact", { campusId: member.campusId }));
              const canManage = canManageMember(member);
              const canManageAssignments = canManageAdministrativeAssignments(actor, member.campusId);
              return (
                <article key={member.id} className="surface-card rounded-2xl p-5">
                  <div className="flex items-start gap-4">
                    <MemberAvatar
                      name={member.name}
                      src={can(actor, "files:read.private", { campusId: member.campusId }) && member.photoFileId ? `/api/members/${member.id}/photo` : null}
                      size="lg"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <Link href={`/admin/members/${member.id}`} className="text-base font-semibold text-[var(--app-link)] hover:underline">{member.name}</Link>
                        <StatusBadge status={member.status} />
                      </div>
                      <p className="mt-1 text-sm text-[var(--app-text-muted)]">
                        {[member.campus?.key, member.academicLevel ? `${member.academicLevel}L` : null, contact ? member.email : "Contact restricted"].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                  </div>
                  <dl className="mt-4 grid grid-cols-2 gap-2 text-xs">
                    <div>
                      <dt className="font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Units</dt>
                      <dd className="mt-0.5 text-[var(--app-text-secondary)]">{member.unitMemberships.map((m) => m.unit.name).join(", ") || "—"}</dd>
                    </div>
                    <div>
                      <dt className="font-semibold uppercase tracking-wide text-[var(--app-text-subtle)]">Family</dt>
                      <dd className="mt-0.5 text-[var(--app-text-secondary)]">{member.familyMemberships.map((m) => m.family.identity.name).join(", ") || "—"}</dd>
                    </div>
                  </dl>
                  <Link href={`/admin/members/${member.id}`} className="mt-4 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
                    {canManageAssignments ? "View / manage positions →" : "View member →"}
                  </Link>
                  {canManage ? statusForm(member, true) : null}
                  {canDelete ? (
                    <Link href={`/admin/members/${member.id}#delete-member`} className="mt-3 block text-xs font-semibold text-red-600 hover:underline">
                      Delete member
                    </Link>
                  ) : null}
                </article>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}
