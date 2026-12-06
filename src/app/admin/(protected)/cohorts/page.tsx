import { getAdminActor } from "@/lib/auth/admin-server";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { can } from "@/lib/rbac/authorize";
import { COHORT_CONFIRMATION, COHORT_LEVELS, previewCohort } from "@/modules/membership/cohort.service";
import { promoteCohortAction } from "@/app/admin/actions";

const ERROR_MESSAGES: Record<string, string> = {
  CAMPUS_REQUIRED: "Choose GK or Bosso.",
  INVALID_FROM_LEVEL: "Choose a valid current level.",
  INVALID_TO_LEVEL: "Choose a valid target level.",
  TARGET_MUST_BE_HIGHER: "The target level must be higher than the current level.",
  TARGET_FAMILY_NOT_FOUND: "The target family for that level does not exist on this campus.",
  TARGET_FAMILY_PLACEHOLDER: "The 100L family is an unnamed placeholder. Choose a named target family.",
  FORBIDDEN: "You do not have permission to promote cohorts on that campus.",
  REASON_REQUIRED: "Enter a reason for the promotion.",
  CONFIRMATION_REQUIRED: `Type ${COHORT_CONFIRMATION} exactly.`,
  NO_ELIGIBLE_MEMBERS: "No eligible members were found. Family Heads are skipped automatically.",
};

export default async function CohortsPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; from?: string; to?: string; error?: string; promoted?: string; skipped?: string; family?: string }>;
}) {
  const actor = await getAdminActor();
  if (!actor) return null;

  const params = await searchParams;
  const campuses = (await prisma.campus.findMany({ orderBy: { name: "asc" } })).filter(
    (campus) => actor.isSuperAdmin || (can(actor, "members:manage", { campusId: campus.id }) && can(actor, "families:reassign", { campusId: campus.id })),
  );

  if (campuses.length === 0) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have permission to promote cohorts.</p>;
  }

  const campusKey = (params.campus ?? campuses[0]?.key ?? "").toUpperCase();
  const fromLevel = params.from ?? "100";
  const toLevel = params.to ?? String(Math.min(Number(fromLevel) + 100, 500));
  const preview = campusKey ? await previewCohort(actor, { campusKey, fromLevel, toLevel }) : null;

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Membership"
        title="Cohort promotion"
        description="Move a campus cohort to its next academic level and family. Family membership history is preserved as LEFT records."
      />

      {params.promoted ? (
        <Notice tone="success">
          Promoted {params.promoted} member(s) to {params.family ?? "the target family"}. {params.skipped && params.skipped !== "0" ? `${params.skipped} member(s) were skipped.` : ""}
        </Notice>
      ) : null}
      {params.error ? <Notice tone="error">{ERROR_MESSAGES[params.error] ?? `Promotion failed (${params.error}).`}</Notice> : null}

      <Card title="Choose the cohort" description="Preview first. Nothing changes until you confirm.">
        <form method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 xl:items-end">
          <label className="field-label">
            Campus
            <select name="campus" defaultValue={campusKey} className="field">
              {campuses.map((campus) => <option key={campus.id} value={campus.key}>{campus.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            Current level
            <select name="from" defaultValue={fromLevel} className="field">
              {COHORT_LEVELS.slice(0, -1).map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
          </label>
          <label className="field-label">
            Target level
            <select name="to" defaultValue={toLevel} className="field">
              {COHORT_LEVELS.map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
          </label>
          <button className="btn-primary">Preview cohort</button>
        </form>
      </Card>

      {preview && !preview.ok ? <Notice tone="error">{ERROR_MESSAGES[preview.reason] ?? `Preview failed (${preview.reason}).`}</Notice> : null}

      {preview?.ok ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card title="Cohort" description="Campus and level"><p className="text-lg font-black text-[var(--app-text)]">{preview.campus.name} · {preview.fromLevel}L → {preview.toLevel}L</p></Card>
            <Card title="Target family" description="All eligible members move here"><p className="text-lg font-black text-[var(--app-text)]">{preview.targetFamily.name}</p></Card>
            <Card title="Members" description="Eligible / skipped"><p className="text-3xl font-black text-[var(--app-text)]">{preview.promotable} <span className="text-base font-semibold text-[var(--app-text-muted)]">/ {preview.skipped} skipped</span></p></Card>
          </div>

          <Card title="Preview" description="Family Heads with active terms are skipped to avoid orphaning their family. Their level is not changed here.">
            {preview.members.length === 0 ? <EmptyState message="No active members at that level on this campus." /> : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="text-xs uppercase tracking-wide text-[var(--app-text-subtle)]">
                    <tr><th className="px-2 py-2">Member</th><th className="px-2 py-2">Current family</th><th className="px-2 py-2">Result</th></tr>
                  </thead>
                  <tbody>
                    {preview.members.map((member) => (
                      <tr key={member.id} className="border-t border-[var(--app-border)]">
                        <td className="px-2 py-2 font-medium text-[var(--app-text)]">{member.name}</td>
                        <td className="px-2 py-2 text-[var(--app-text-muted)]">{member.currentFamily ?? "No family"}</td>
                        <td className="px-2 py-2">
                          {member.skippedReason ? <span className="rounded-full bg-amber-50 px-2 py-1 text-xs font-bold text-amber-700">Skipped: active Family Head</span> : <span className="text-xs font-semibold text-emerald-700">Move to {preview.targetFamily.name}</span>}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {preview.promotable > 0 ? (
            <Card title="Apply promotion" description="This changes the academic level and active family for every eligible member shown above.">
              <form action={promoteCohortAction} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end">
                <input type="hidden" name="campusKey" value={preview.campus.key} />
                <input type="hidden" name="fromLevel" value={preview.fromLevel} />
                <input type="hidden" name="toLevel" value={preview.toLevel} />
                <label className="field-label">
                  Reason
                  <input name="reason" required placeholder="Why is this cohort moving?" className="field" />
                </label>
                <label className="field-label">
                  Type {COHORT_CONFIRMATION}
                  <input name="confirmation" required autoComplete="off" spellCheck={false} placeholder={COHORT_CONFIRMATION} className="field font-mono" />
                </label>
                <button className="btn-primary">Promote {preview.promotable} member(s)</button>
              </form>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
