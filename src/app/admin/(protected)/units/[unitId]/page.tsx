import { notFound } from "next/navigation";
import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can } from "@/lib/rbac/authorize";
import { assignUnitHeadAction, decideUnitApplicationAction, setMembershipStatusAction, updateUnitAction } from "@/app/admin/actions";

export default async function UnitAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ unitId: string }>;
  searchParams: Promise<{ decided?: string; assigned?: string; updated?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const { unitId } = await params;
  const { error } = await searchParams;

  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    include: {
      campus: true,
      memberships: {
        where: { status: "ACTIVE" },
        include: { user: { select: { id: true, name: true, gender: true, academicLevel: true } } },
        orderBy: { role: "asc" },
      },
      applications: {
        where: { status: "PENDING" },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!unit) notFound();
  const allowed = can(actor, "units:manage", { unitId: unit.id }) || can(actor, "units:manage", { campusId: unit.campusId }) || can(actor, "system:manage");
  if (!allowed) return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have access to this unit.</p>;

  const canManageCampusUnits = can(actor, "units:manage", { campusId: unit.campusId });
  const candidates = await prisma.user.findMany({
    where: canManageCampusUnits
      ? { campusId: unit.campusId, status: "ACTIVE" }
      : { status: "ACTIVE", unitMemberships: { some: { unitId: unit.id, status: "ACTIVE" } } },
    select: { id: true, name: true, academicLevel: true },
    orderBy: { name: "asc" },
    take: 500,
  });
  const canDecide = can(actor, "units:membership.decide", { unitId: unit.id }) || can(actor, "units:membership.decide", { campusId: unit.campusId });
  const canManage = can(actor, "units:manage", { unitId: unit.id }) || can(actor, "units:manage", { campusId: unit.campusId });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Unit administration"
        title={unit.name}
        description={`${unit.campus.name} campus · ${unit.headDesignation}${unit.alias ? ` · ${unit.alias}` : ""}`}
        actions={<StatusBadge status={unit.isActive ? "ACTIVE" : "ARCHIVED"} />}
      />
      {error ? <Notice tone="error">That unit change could not be completed ({error}).</Notice> : null}

      {canManage ? (
        <Card title="Unit configuration" description="These values are configurable records. Changing them does not create a new unit or duplicate the Unit Head identity.">
          <form action={updateUnitAction} className="grid gap-3 sm:grid-cols-2">
            <input type="hidden" name="unitId" value={unit.id} />
            <label className="field-label">
              Name
              <input name="name" required defaultValue={unit.name} className="field" />
            </label>
            <label className="field-label">
              Head designation
              <input name="headDesignation" required defaultValue={unit.headDesignation} className="field" />
            </label>
            <label className="field-label">
              Alias
              <input name="alias" defaultValue={unit.alias ?? ""} className="field" />
            </label>
            <label className="field-label">
              Description
              <input name="description" defaultValue={unit.description ?? ""} className="field" />
            </label>
            <label className="flex items-center gap-2 text-sm text-[var(--app-text-secondary)]">
              <input name="isActive" type="checkbox" defaultChecked={unit.isActive} /> Active
            </label>
            <div className="flex items-end">
              <PendingButton label="Save unit" pendingLabel="Saving…" className="btn-primary" />
            </div>
          </form>
        </Card>
      ) : null}

      <Card title="Unit Head">
        <p className="text-sm">
          Current: {unit.memberships.find((m) => m.role === "HEAD")?.user.name ?? "Vacant"}
        </p>
        {canManage ? (
          <form action={assignUnitHeadAction} className="mt-2 flex flex-wrap items-end gap-2">
            <input type="hidden" name="unitId" value={unit.id} />
            <input type="hidden" name="returnTo" value={`/admin/units/${unit.id}`} />
            <select name="userId" required className="rounded-md border border-slate-300 p-1.5 text-sm">
              <option value="">Select member</option>
              {candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
            </select>
            <button className="rounded-md bg-[var(--app-brand-solid)] px-3 py-1.5 text-sm text-white">Set Unit Head</button>
          </form>
        ) : null}
        <p className="mt-2 text-xs text-slate-400">
          The Unit Head receives scoped administrative access to this unit only. Other unit executives receive no administrative access.
        </p>
      </Card>

      <Card title={`Pending applications (${unit.applications.length})`}>
        {unit.applications.length === 0 ? <EmptyState message="No pending applications." /> : (
          <ul className="space-y-2 text-sm">
            {unit.applications.map((application) => (
              <li key={application.id} className="rounded-md border border-slate-100 p-2">
                <p>{application.user.name}{application.note ? ` — ${application.note}` : ""}</p>
                {canDecide ? (
                  <div className="mt-1 flex gap-2">
                    <form action={decideUnitApplicationAction}>
                      <input type="hidden" name="applicationId" value={application.id} />
                      <input type="hidden" name="decision" value="APPROVED" />
                      <input type="hidden" name="returnTo" value={`/admin/units/${unit.id}`} />
                      <button className="text-xs text-green-700 hover:underline">Approve</button>
                    </form>
                    <form action={decideUnitApplicationAction}>
                      <input type="hidden" name="applicationId" value={application.id} />
                      <input type="hidden" name="decision" value="REJECTED" />
                      <input type="hidden" name="returnTo" value={`/admin/units/${unit.id}`} />
                      <button className="text-xs text-red-600 hover:underline">Reject</button>
                    </form>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Members (${unit.memberships.length})`}>
        <ul className="divide-y divide-slate-100 text-sm">
          {unit.memberships.map((membership) => (
            <li key={membership.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{membership.user.name} {membership.role === "HEAD" ? "(Head)" : ""}</span>
              {canManage && membership.role !== "HEAD" ? (
                <form action={setMembershipStatusAction} className="flex items-center gap-1">
                  <input type="hidden" name="kind" value="unit" />
                  <input type="hidden" name="membershipId" value={membership.id} />
                  <input type="hidden" name="status" value="REMOVED" />
                  <input type="hidden" name="returnTo" value={`/admin/units/${unit.id}`} />
                  <input name="reason" placeholder="Reason" required className="w-32 rounded-md border border-[var(--app-border-strong)] bg-[var(--app-surface)] p-1 text-xs" />
                  <ConfirmSubmit
                    label="Remove"
                    confirmLabel="Remove member"
                    title="Remove this member from the unit?"
                    description={`${membership.user.name} will lose active membership in ${unit.name}. Historical membership records are retained.`}
                    className="rounded-md border border-red-200 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                  />
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
