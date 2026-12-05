import Link from "next/link";
import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { can, campusIdsFor, familyIdsFor, hasPermissionAssignment } from "@/lib/rbac/authorize";
import { ExportLinks } from "@/components/reports/ExportLinks";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { deleteFamilyAction } from "@/app/admin/actions";

export default async function AdminFamiliesPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; deleted?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const { error, deleted } = await searchParams;
  if (!hasPermissionAssignment(actor, ["families:manage", "families:membership.decide", "families:head.assign"])) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have family administration access.</p>;
  }

  const system = can(actor, "system:manage", {});
  const canDelete = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, ["families:manage", "families:membership.decide", "families:head.assign"]);
  const familyIds = familyIdsFor(actor, ["families:manage", "families:membership.decide", "families:head.assign"]);
  const families = await prisma.campusFamily.findMany({
    where: system
      ? { isActive: true }
      : {
          isActive: true,
          OR: [
            ...(familyIds.length ? [{ id: { in: familyIds } }] : []),
            ...(campusIds.length ? [{ campusId: { in: campusIds } }] : []),
          ],
        },
    include: {
      campus: true,
      identity: true,
      headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
      _count: { select: { memberships: true, applications: true } },
    },
    orderBy: [{ campus: { name: "asc" } }, { identity: { level: "asc" } }],
  });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="People"
        title="Families"
        description="Families you are authorized to administer. Family Heads only see their own family."
        actions={<ExportLinks type="families" />}
      />
      {error ? (
        <Notice tone="error">
          {error === "HAS_DEPENDENCIES"
            ? "This family still has programs, announcements or files. Remove those first, or deactivate the family instead."
            : error === "FORBIDDEN"
              ? "Only the Super Administrator can permanently delete a family."
              : `That family could not be deleted (${error}).`}
        </Notice>
      ) : null}
      {deleted ? <Notice tone="success">Family deleted.</Notice> : null}
      {families.length === 0 ? (
        <EmptyState message="No families in your administrative scope." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {families.map((family) => (
            <Card key={family.id} title={family.identity.name} description={`${family.identity.level}L cohort${family.identity.isPlaceholder ? " · name pending" : ""}`}>
              <p className="text-sm text-slate-600">{family.campus.name} campus</p>
              <p className="mt-1 text-xs text-slate-500">
                Head: {family.headTerms[0]?.user.name ?? "Vacant"}
                {family.identity.level === "500" && family.headTerms[0] ? " · FYB Cord" : ""}
              </p>
              <p className="mt-1 text-xs text-slate-500">{family._count.memberships} members · {family._count.applications} applications</p>
              <Link href={`/admin/families/${family.id}`} className="mt-4 inline-block text-sm font-semibold text-[var(--app-link)] hover:underline">
                Manage family →
              </Link>
              {canDelete ? (
                <form action={deleteFamilyAction} className="mt-4 flex flex-wrap items-end gap-2 border-t border-red-200 pt-3">
                  <input type="hidden" name="familyId" value={family.id} />
                  <label className="field-label min-w-40 flex-1 text-xs">
                    Deletion reason
                    <input name="reason" required className="field mt-1 text-xs" />
                  </label>
                  <ConfirmSubmit
                    label="Delete family"
                    confirmLabel="Delete permanently"
                    title="Delete this family permanently?"
                    description={`${family.identity.name} (${family.identity.level}L) at ${family.campus.name} will be removed with ${family._count.memberships} membership(s). This cannot be undone.`}
                    className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 hover:bg-red-100"
                  />
                </form>
              ) : null}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
