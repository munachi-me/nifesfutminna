import Link from "next/link";
import { notFound } from "next/navigation";
import {
  assignAdministrativePositionAction,
  revokeAdministrativeAssignmentAction,
  setAccountStatusAction,
} from "@/app/admin/actions";
import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { can, canManageAdministrativeAssignments } from "@/lib/rbac/authorize";
import {
  listAssignablePositions,
  listAssignmentHistory,
  listMemberAdministrativeAssignments,
} from "@/modules/administration/administrative-assignments.service";

const ERROR_LABELS: Record<string, string> = {
  FORBIDDEN: "You do not have authority to change this member's administrative privileges.",
  INACTIVE_MEMBER: "Administrative positions can only be assigned to an active member account.",
  SELF_ASSIGN_FORBIDDEN: "You cannot grant yourself an additional administrative position.",
  SELF_REVOKE_FORBIDDEN: "You cannot remove your own administrative position.",
  ASSIGNMENT_FORBIDDEN: "That appointment requires campus President, Vice-President or Super Administrator authority.",
  COHORT_MISMATCH: "That family is not the member's current academic cohort.",
  CAMPUS_MISMATCH: "The member and the position must belong to the same campus.",
  INVALID_POSITION: "Select a valid administrative position.",
  POSITION_NOT_FOUND: "That position no longer exists.",
  UNIT_NOT_FOUND: "That unit no longer exists.",
  FAMILY_NOT_FOUND: "That family no longer exists.",
  ALREADY_INACTIVE: "That administrative assignment is already inactive.",
  ROLE_NOT_REVOCABLE_HERE: "That assignment cannot be removed from this page.",
};

function formatDate(value: Date | null | undefined): string {
  return value ? new Intl.DateTimeFormat("en-NG", { dateStyle: "medium", timeStyle: "short" }).format(value) : "—";
}

export default async function MemberAdministrationPage({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<{ assigned?: string; revoked?: string; error?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) notFound();
  const { userId } = await params;
  const query = await searchParams;

  const member = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      campus: { select: { key: true, name: true } },
      unitMemberships: {
        where: { status: "ACTIVE" },
        include: { unit: { select: { name: true } } },
      },
      familyMemberships: {
        where: { status: "ACTIVE" },
        include: { family: { include: { identity: true } } },
      },
      tags: { include: { tag: true } },
    },
  });
  if (!member || !member.campusId) notFound();
  if (!canManageAdministrativeAssignments(actor, member.campusId)) notFound();

  const canReadContact = can(actor, "members:read.contact", { campusId: member.campusId });
  const [assignable, assignments, history] = await Promise.all([
    listAssignablePositions(actor, member.campusId),
    listMemberAdministrativeAssignments(member.id),
    listAssignmentHistory(member.id),
  ]);

  const now = new Date();
  const activeAssignments = assignments.filter(
    (assignment) => !assignment.effectiveUntil || assignment.effectiveUntil > now,
  );
  const pastAssignments = assignments.filter(
    (assignment) => assignment.effectiveUntil && assignment.effectiveUntil <= now,
  );
  const isSelf = !actor.isSuperAdmin && actor.id === member.id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link href="/admin/members" className="text-xs font-semibold text-[var(--app-link)] hover:underline">
            ← Back to member administration
          </Link>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[var(--app-text)]">{member.name}</h1>
          <p className="mt-1 text-sm text-slate-500">
            {member.campus?.name} Campus · {member.department ?? "No department"} · {member.academicLevel ?? "No level"} ·{" "}
            {member.status}
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
          {canReadContact ? member.email : "Contact restricted"}
        </span>
      </div>

      {query.error ? (
        <p className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {ERROR_LABELS[query.error] ?? "The administrative change could not be completed."}
        </p>
      ) : null}
      {query.assigned ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          Administrative position assigned.
        </p>
      ) : null}
      {query.revoked ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700">
          Administrative privileges removed. The member account remains active.
        </p>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-lg font-bold">Member identity</h2>
        <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Phone</dt>
            <dd className="mt-1">{canReadContact ? member.phone ?? "Not provided" : "Restricted"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Gender</dt>
            <dd className="mt-1">{member.gender ?? "Not provided"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Matric number</dt>
            <dd className="mt-1">{canReadContact ? member.matricNumber ?? "Not provided" : "Restricted"}</dd>
          </div>
          <div>
            <dt className="text-xs font-semibold uppercase tracking-wide text-slate-400">Location</dt>
            <dd className="mt-1">{canReadContact ? member.location ?? "Not provided" : "Restricted"}</dd>
          </div>
        </dl>
        <div className="mt-4 flex flex-wrap gap-2">
          {member.tags.map((tag) => (
            <span key={tag.id} className="rounded-full bg-[var(--app-brand-soft)] px-3 py-1 text-xs font-semibold text-[var(--app-brand-text)]">
              {tag.tag.name}
            </span>
          ))}
          {member.unitMemberships.map((membership) => (
            <span key={membership.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {membership.unit.name}
            </span>
          ))}
          {member.familyMemberships.map((membership) => (
            <span key={membership.id} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
              {membership.family.identity.name} Family
            </span>
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-lg font-bold">Administrative positions</h2>
        <p className="mt-1 text-sm text-slate-500">Only the positions listed here grant administrative access.</p>
        {isSelf ? (
          <p className="mt-4 rounded-xl bg-amber-50 p-3 text-sm text-amber-800">
            You cannot grant or remove your own administrative privileges. Another authorized administrator must do it.
          </p>
        ) : null}
        <div className="mt-4 space-y-3">
          {activeAssignments.length === 0 ? <p className="text-sm text-slate-500">No active administrative positions.</p> : null}
          {activeAssignments.map((assignment) => (
            <div key={assignment.id} className="rounded-xl border border-slate-200 p-4">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{assignment.label}</p>
                  <p className="mt-1 text-xs text-slate-500">
                    {assignment.campusKey ?? "Campus"} · since {formatDate(assignment.effectiveFrom)}
                    {assignment.grantedByName ? ` · granted by ${assignment.grantedByName}` : ""}
                  </p>
                  <p className="mt-2 text-[11px] leading-5 text-slate-500">
                    {assignment.permissions.join(" · ") || "No permissions"}
                  </p>
                </div>
                {!isSelf ? (
                  <form action={revokeAdministrativeAssignmentAction} className="flex items-center gap-2">
                    <input type="hidden" name="userId" value={member.id} />
                    <input type="hidden" name="assignmentId" value={assignment.id} />
                    <input
                      name="reason"
                      required
                      placeholder="Reason for removal"
                      className="w-48 rounded-lg border border-slate-300 px-2 py-1.5 text-xs"
                    />
                    <button type="submit" className="rounded-lg bg-red-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-red-700">
                      Remove
                    </button>
                  </form>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      </section>

      {!isSelf ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-lg font-bold">Assign an administrative position</h2>
          <p className="mt-1 text-sm text-slate-500">
            This adds the position, its tag and its scoped permissions to the existing member account. It does not create a separate account.
          </p>
          <form action={assignAdministrativePositionAction} className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <input type="hidden" name="userId" value={member.id} />
            <select name="positionKey" required className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="">Select a position</option>
              {assignable.map((position) => (
                <option key={position.key} value={position.key}>
                  {position.label}
                </option>
              ))}
            </select>
            <input
              name="reason"
              placeholder="Reason or appointment note"
              className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <button type="submit" className="rounded-xl bg-[var(--app-brand-solid)] px-4 py-2 text-sm font-bold text-white hover:bg-[var(--app-brand-solid-hover)]">
              Assign position
            </button>
          </form>
        </section>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-lg font-bold">Account status</h2>
        <p className="mt-1 text-sm text-slate-500">
          Changing status does not delete the member. Graduated accounts keep their historical records.
        </p>
        <form action={setAccountStatusAction} className="mt-4 flex flex-wrap items-end gap-3">
          <input type="hidden" name="userId" value={member.id} />
          <label className="text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Status</span>
            <select name="status" defaultValue={member.status} className="rounded-xl border border-slate-300 px-3 py-2 text-sm">
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="GRADUATED">Graduated</option>
              <option value="DEACTIVATED">Deactivated</option>
            </select>
          </label>
          <label className="min-w-64 flex-1 text-sm">
            <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-400">Reason</span>
            <input name="reason" required className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm" />
          </label>
          <button type="submit" className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-700 hover:bg-slate-50">
            Update status
          </button>
        </form>
      </section>

      {pastAssignments.length > 0 ? (
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="font-display text-lg font-bold">Previous positions</h2>
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {pastAssignments.map((assignment) => (
              <li key={assignment.id} className="py-2">
                <span className="font-medium">{assignment.label}</span>
                <span className="text-slate-500"> · ended {formatDate(assignment.effectiveUntil)}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-display text-lg font-bold">Assignment history</h2>
        {history.length === 0 ? (
          <p className="mt-3 text-sm text-slate-500">No administrative assignment changes have been recorded for this member yet.</p>
        ) : (
          <ul className="mt-3 divide-y divide-slate-100 text-sm">
            {history.map((entry) => (
              <li key={entry.id} className="py-3">
                <p className="font-medium">
                  {entry.action === "admin.assignment.grant" ? "Position granted" : "Position revoked"} · {formatDate(entry.createdAt)}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  By {entry.actor?.name ?? entry.actorLabel ?? "System"}
                  {entry.reason ? ` · ${entry.reason}` : ""}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
