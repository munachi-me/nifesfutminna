import Link from "next/link";
import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, campusIdsFor, hasPermissionAssignment, unitIdsFor } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteUnitAction } from "@/app/admin/actions";

export default async function AdminUnitsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const { error, deleted } = await searchParams;
  if (!hasPermissionAssignment(actor, ["units:manage", "units:membership.decide"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have unit administration access.</p>;
  }

  const system = can(actor, "system:manage", {});
  const canDelete = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, ["units:manage", "units:membership.decide"]);
  const unitIds = unitIdsFor(actor, ["units:manage", "units:membership.decide"]);
  const units = await prisma.unit.findMany({
    where: system
      ? { isActive: true }
      : {
          isActive: true,
          OR: [
            ...(unitIds.length ? [{ id: { in: unitIds } }] : []),
            ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ],
        },
    include: {
      campus: true,
      memberships: { where: { role: "HEAD", status: "ACTIVE" }, include: { user: { select: { name: true } } } },
      _count: { select: { memberships: true, applications: true } },
    },
    orderBy: [{ campus: { name: "asc" } }, { name: "asc" }],
  });
  const unitGroups = Object.values(
    units.reduce<Record<string, typeof units>>((groups, unit) => {
      (groups[unit.key] ??= []).push(unit);
      return groups;
    }, {}),
  ).map((items) => ({
    key: items[0]!.key,
    name: items[0]!.name,
    alias: items[0]!.alias,
    campusGroups: [...items].sort((a, b) => (a.campus.key === "GK" ? -1 : b.campus.key === "GK" ? 1 : 0)),
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Units"
        description={`${unitGroups.length} ${unitGroups.length === 1 ? "unit" : "units"} in your scope. There are nine configured unit types, each with a GK and Bosso group and Unit Head.`}
        actions={<ExportLinks type="units" />}
      />
      {error ? (
        <Notice tone="error">
          {error === "HAS_DEPENDENCIES"
            ? "This unit still has programs, announcements, service requests or files. Remove those first, or deactivate the unit instead."
            : error === "FORBIDDEN"
              ? "Only the Super Administrator can permanently delete a unit."
              : `That unit could not be deleted (${error}).`}
        </Notice>
      ) : null}
      {deleted ? <Notice tone="success">Unit deleted.</Notice> : null}
      {unitGroups.length === 0 ? (
        <EmptyState message="No units in your administrative scope." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {unitGroups.map((group) => (
            <Card key={group.key} title={group.name} description={group.alias ?? undefined}>
              <div className="space-y-3">
                {group.campusGroups.map((unit) => (
                  <div key={unit.id} className="rounded-xl border border-[var(--app-border)] p-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-bold uppercase tracking-[0.12em] text-[var(--app-text-subtle)]">
                          {unit.campus.key} · {unit.campus.name}
                        </p>
                        <p className="mt-1 text-sm text-slate-600">{unit.headDesignation}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          Head: {unit.memberships[0]?.user.name ?? "Vacant"} · {unit._count.memberships} members · {unit._count.applications} applications
                        </p>
                      </div>
                      <Link href={`/admin/units/${unit.id}`} className="text-xs font-semibold text-[var(--app-link)] hover:underline">
                        Manage {unit.campus.key} →
                      </Link>
                    </div>
                    {canDelete ? (
                      <form action={deleteUnitAction} className="mt-3 flex flex-wrap items-end gap-2 border-t border-red-200 pt-3">
                        <input type="hidden" name="unitId" value={unit.id} />
                        <label className="field-label min-w-40 flex-1 text-xs">
                          Deletion reason
                          <input name="reason" required className="field mt-1 text-xs" />
                        </label>
                        <ConfirmSubmit
                          label="Delete unit"
                          confirmLabel="Delete permanently"
                          title="Delete this campus unit permanently?"
                          description={`“${unit.name}” at ${unit.campus.key} and its ${unit._count.memberships} membership(s) will be removed. This cannot be undone.`}
                          className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                        />
                      </form>
                    ) : null}
                  </div>
                ))}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
