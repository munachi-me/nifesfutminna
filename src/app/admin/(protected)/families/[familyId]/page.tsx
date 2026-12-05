import { notFound } from "next/navigation";
import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader, StatusBadge } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { ConfirmSubmit } from "@/components/ConfirmSubmit";
import { can } from "@/lib/rbac/authorize";
import {
  assignFamilyHeadAction,
  decideFamilyApplicationAction,
  reassignFamilyAction,
  setMembershipStatusAction,
  updateFamilyAction,
} from "@/app/admin/actions";

export default async function FamilyAdmin({
  params,
  searchParams,
}: {
  params: Promise<{ familyId: string }>;
  searchParams: Promise<{ decided?: string; assigned?: string; reassigned?: string; updated?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;
  const { familyId } = await params;
  const { error } = await searchParams;

  const family = await prisma.campusFamily.findUnique({
    where: { id: familyId },
    include: {
      campus: true,
      identity: true,
      headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
      memberships: {
        where: { status: "ACTIVE" },
        include: { user: { select: { id: true, name: true, gender: true, academicLevel: true } } },
      },
      applications: {
        where: { status: "PENDING" },
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });
  if (!family) notFound();
  const allowed =
    can(actor, "families:manage", { familyId: family.id }) ||
    can(actor, "families:manage", { campusId: family.campusId }) ||
    can(actor, "system:manage");
  if (!allowed) return <p className="rounded-md bg-red-50 p-4 text-sm text-red-700">You do not have access to this family.</p>;

  const candidates = await prisma.user.findMany({
    where: { campusId: family.campusId, academicLevel: family.identity.level, status: "ACTIVE" },
    select: { id: true, name: true },
    orderBy: { name: "asc" },
    take: 500,
  });
  const otherFamilies = await prisma.campusFamily.findMany({
    where: { campusId: family.campusId, id: { not: family.id }, isActive: true },
    include: { identity: true },
    orderBy: { identity: { level: "asc" } },
  });
  const canDecide = can(actor, "families:membership.decide", { familyId: family.id }) || can(actor, "families:membership.decide", { campusId: family.campusId });
  const canManage = can(actor, "families:manage", { familyId: family.id }) || can(actor, "families:manage", { campusId: family.campusId });
  const canReassign = can(actor, "families:reassign", { familyId: family.id }) || can(actor, "families:reassign", { campusId: family.campusId });

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Family administration"
        title={`${family.identity.name} Family`}
        description={`${family.campus.name} campus · ${family.identity.level}L cohort${family.identity.level === "500" ? " · FYB Cord is held by the Family Head" : ""}`}
        actions={<StatusBadge status={family.isActive ? "ACTIVE" : "ARCHIVED"} />}
      />
      {error ? <Notice tone="error">That family change could not be completed ({error}).</Notice> : null}
      {canManage ? (
        <Card title="Family configuration" description="Family identity follows its student cohort. Update the description or active state; do not create a second identity.">
          <form action={updateFamilyAction} className="grid gap-3 sm:grid-cols-[1fr_auto]">
            <input type="hidden" name="familyId" value={family.id} />
            <label className="field-label">
              Description
              <input name="description" defaultValue={family.description ?? ""} className="field" />
            </label>
            <div className="flex items-end gap-3">
              <label className="flex items-center gap-2 pb-2 text-sm text-[var(--app-text-secondary)]">
                <input name="isActive" type="checkbox" defaultChecked={family.isActive} /> Active
              </label>
              <PendingButton label="Save family" pendingLabel="Saving…" className="btn-primary" />
            </div>
          </form>
        </Card>
      ) : null}

      <Card title="Family Head">
        <p className="text-sm">Current: {family.headTerms[0]?.user.name ?? "Vacant"}</p>
        {family.identity.level === "500" && family.headTerms[0] ? (
          <p className="mt-1 text-xs text-slate-500">This person also holds the FYB Cord designation. It is the same appointment, not a second person.</p>
        ) : null}
        {canManage ? (
          <form action={assignFamilyHeadAction} className="mt-2 flex flex-wrap items-end gap-2">
            <input type="hidden" name="familyId" value={family.id} />
            <input type="hidden" name="returnTo" value={`/admin/families/${family.id}`} />
            <select name="userId" required className="rounded-md border border-slate-300 p-1.5 text-sm">
              <option value="">Select cohort member</option>
              {candidates.map((candidate) => <option key={candidate.id} value={candidate.id}>{candidate.name}</option>)}
            </select>
            <button className="rounded-md bg-[var(--app-brand-solid)] px-3 py-1.5 text-sm text-white">Set Family Head</button>
          </form>
        ) : null}
      </Card>

      <Card title={`Pending applications (${family.applications.length})`}>
        {family.applications.length === 0 ? <EmptyState message="No pending applications." /> : (
          <ul className="space-y-2 text-sm">
            {family.applications.map((application) => (
              <li key={application.id} className="rounded-md border border-slate-100 p-2">
                <p>{application.user.name}{application.note ? ` — ${application.note}` : ""}</p>
                {canDecide ? (
                  <div className="mt-1 flex gap-2">
                    <form action={decideFamilyApplicationAction}>
                      <input type="hidden" name="applicationId" value={application.id} />
                      <input type="hidden" name="decision" value="APPROVED" />
                      <input type="hidden" name="returnTo" value={`/admin/families/${family.id}`} />
                      <button className="text-xs text-green-700 hover:underline">Approve</button>
                    </form>
                    <form action={decideFamilyApplicationAction}>
                      <input type="hidden" name="applicationId" value={application.id} />
                      <input type="hidden" name="decision" value="REJECTED" />
                      <input type="hidden" name="returnTo" value={`/admin/families/${family.id}`} />
                      <button className="text-xs text-red-600 hover:underline">Reject</button>
                    </form>
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card title={`Members (${family.memberships.length})`}>
        <ul className="divide-y divide-slate-100 text-sm">
          {family.memberships.map((membership) => (
            <li key={membership.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <span>{membership.user.name} {membership.role === "HEAD" ? "(Head)" : ""}</span>
              {canManage && membership.role !== "HEAD" ? (
                <form action={setMembershipStatusAction} className="flex items-center gap-1">
                  <input type="hidden" name="kind" value="family" />
                  <input type="hidden" name="membershipId" value={membership.id} />
                  <input type="hidden" name="status" value="REMOVED" />
                  <input type="hidden" name="returnTo" value={`/admin/families/${family.id}`} />
                  <input name="reason" placeholder="Reason" required className="w-32 rounded-md border border-[var(--app-border-strong)] bg-[var(--app-surface)] p-1 text-xs" />
                  <ConfirmSubmit
                    label="Remove"
                    confirmLabel="Remove member"
                    title="Remove this member from the family?"
                    description={`${membership.user.name} will lose active membership in ${family.identity.name} Family. Historical membership records are retained.`}
                    className="rounded-md border border-red-200 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-50"
                  />
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      </Card>

      {canReassign ? (
        <Card title="Reassign a member to another family">
          <p className="text-xs text-slate-500">Family reassignment is an authorized administrative process. Cohort match and campus scope are enforced.</p>
          <form action={reassignFamilyAction} className="mt-2 flex flex-wrap items-end gap-2">
            <select name="userId" required className="rounded-md border border-slate-300 p-1.5 text-sm">
              <option value="">Select member</option>
              {family.memberships.map((membership) => <option key={membership.user.id} value={membership.user.id}>{membership.user.name}</option>)}
            </select>
            <select name="familyId" required className="rounded-md border border-slate-300 p-1.5 text-sm">
              <option value="">Target family</option>
              {otherFamilies.map((target) => <option key={target.id} value={target.id}>{target.identity.name} ({target.identity.level}L)</option>)}
            </select>
            <input name="reason" required placeholder="Reason" className="rounded-md border border-slate-300 p-1.5 text-sm" />
            <button className="rounded-md bg-[var(--app-brand-solid)] px-3 py-1.5 text-sm text-white">Reassign</button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}
