import { getWorkspaceActor } from "@/lib/auth/workspace";
import { campusShortName } from "@/lib/campus-label";
import { prisma } from "@/lib/db/client";
import { Card, EmptyState, Notice, PageHeader } from "@/components/ui";
import { PendingButton } from "@/components/PendingButton";
import { can } from "@/lib/rbac/authorize";
import { FORUM_CONFIRMATION, FORUM_LEVELS, previewForumPromotion } from "@/modules/membership/forum.service";
import { promoteForumAction } from "@/app/admin/actions";
import { CampusTabs } from "@/components/app/CampusTabs";
import { resolveCampusContext } from "@/lib/rbac/campus-context";
import { campusOwners } from "@/lib/db/campus-owner";

const ERROR_MESSAGES: Record<string, string> = {
  CAMPUS_REQUIRED: "Choose GK or Bosso.",
  INVALID_FROM_LEVEL: "Choose a valid current level.",
  INVALID_TO_LEVEL: "Choose a valid target level.",
  TARGET_MUST_BE_HIGHER: "The target level must be higher than the current level.",
  SOURCE_FORUM_NOT_FOUND: "No active forum is currently at that level on this campus.",
  FORBIDDEN: "You do not have permission to promote forums on that campus.",
  REASON_REQUIRED: "Enter a reason for the promotion.",
  CONFIRMATION_REQUIRED: `Type ${FORUM_CONFIRMATION} exactly.`,
  NO_ELIGIBLE_MEMBERS: "No active members were found in the selected forum.",
};

export default async function ForumsPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; from?: string; to?: string; family?: string; error?: string; promoted?: string; skipped?: string; forums?: string; incoming?: string }>;
}) {
  const actor = await getWorkspaceActor();
  if (!actor) return null;

  const params = await searchParams;
  const campusContext = await resolveCampusContext(actor, ["members:manage", "families:reassign"], params.campus);
  const campuses = campusContext.campuses.filter(
    (campus) => actor.isSuperAdmin || (can(actor, "members:manage", { campusId: campus.id }) && can(actor, "families:reassign", { campusId: campus.id })),
  );
  if (campuses.length === 0) {
    return <p className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">You do not have permission to promote forums.</p>;
  }
  const base = actor.workspaceBase ?? (actor.isSuperAdmin ? "/super-admin" : "/admin");
  const globalDirectory = Boolean(actor.isSuperAdmin && !params.campus && !actor.workspaceBase?.includes("/campus"));
  const selectedCampus = globalDirectory ? null : campusContext.selected;
  const campusKey = selectedCampus?.key ?? "";
  const fromLevel = params.from ?? "100";
  const toLevel = params.to ?? String(Math.min(Number(fromLevel) + 100, 500));
  const familyId = params.family || null;
  const sourceForums = selectedCampus ? await prisma.campusFamily.findMany({
    where: { campusId: selectedCampus.id, isActive: true, academicLevel: fromLevel },
    include: { identity: true, _count: { select: { memberships: { where: { status: "ACTIVE" } } } } },
    orderBy: { identity: { name: "asc" } },
  }) : [];
  const preview = selectedCampus ? await previewForumPromotion(actor, { campusKey, fromLevel, toLevel, familyId }) : null;
  const overview = globalDirectory
    ? await Promise.all((await campusOwners()).map(async (owner) => ({
        owner,
        forums: await owner.db.campusFamily.findMany({
          where: { campusId: owner.campusId, isActive: true },
          include: { identity: true, _count: { select: { memberships: { where: { status: "ACTIVE" } } } } },
          orderBy: { academicLevel: "asc" },
        }),
      })))
    : [];

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Membership"
        title="Forum promotion"
        description="Advance a forum and its members without changing identity."
      />

      {params.promoted ? (
        <Notice tone="success">
          Promoted {params.promoted} member(s) in {params.forums ?? "the selected forum"} from {fromLevel}L to {toLevel}L.
          {params.incoming === "1" ? " The incoming 100L forum, Freshers, is now available." : ""}
          {params.skipped && params.skipped !== "0" ? ` ${params.skipped} member(s) were skipped.` : ""}
        </Notice>
      ) : null}
      {params.error ? <Notice tone="error">{ERROR_MESSAGES[params.error] ?? `Promotion failed (${params.error}).`}</Notice> : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/forum-promotion`}
        params={{ from: params.from, to: params.to, family: params.family }}
        canSwitch={campusContext.canSwitch}
        includeAll={actor.isSuperAdmin}
      />

      {globalDirectory ? (
        <Card title="Choose a campus forum" description="Select GK or Bosso above, or open a forum below. Promotion is always applied to one campus database at a time.">
          {overview.map(({ owner, forums }) => (
            <div key={owner.key} className="border-t border-[var(--app-border)] py-3 first:border-t-0 first:pt-0">
              <p className="text-sm font-semibold text-[var(--app-text)]">{owner.key} campus · {forums.length} active forum{forums.length === 1 ? "" : "s"}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {forums.map((forum) => (
                  <a key={`${owner.key}:${forum.id}`} href={`${base}/forum-promotion?campus=${owner.key.toLowerCase()}&family=${forum.id}`} className="rounded-lg border border-[var(--app-border)] px-2.5 py-1.5 text-xs text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]">
                    {forum.identity.name} ({forum.academicLevel}L · {forum._count.memberships})
                  </a>
                ))}
              </div>
            </div>
          ))}
        </Card>
      ) : null}

      {!globalDirectory ? <Card title="Choose the forum" description="Preview first. Nothing changes until you confirm.">
        <form method="get" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5 xl:items-end">
          <label className="field-label">
            Campus
            <select name="campus" defaultValue={campusKey} className="field">
              {campuses.map((item) => <option key={item.id} value={item.key}>{item.name}</option>)}
            </select>
          </label>
          <label className="field-label">
            Current level
            <select name="from" defaultValue={fromLevel} className="field">
              {FORUM_LEVELS.slice(0, -1).map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
          </label>
          <label className="field-label">
            Target level
            <select name="to" defaultValue={toLevel} className="field">
              {FORUM_LEVELS.map((level) => <option key={level} value={level}>{level}L</option>)}
            </select>
          </label>
          <label className="field-label">
            Forum
            <select name="family" defaultValue={familyId ?? ""} className="field">
              <option value="">All forums at this level</option>
              {sourceForums.map((forum) => (
                <option key={forum.id} value={forum.id}>{forum.identity.name} ({forum.academicLevel}L · {forum._count.memberships} members)</option>
              ))}
            </select>
          </label>
          <PendingButton label="Preview forum" pendingLabel="Loading preview…" />
        </form>
      </Card> : null}

      {preview && !preview.ok ? <Notice tone="error">{ERROR_MESSAGES[preview.reason] ?? `Preview failed (${preview.reason}).`}</Notice> : null}

      {preview?.ok ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <Card title="Campus" description="Promotion scope"><p className="text-lg font-black text-[var(--app-text)]">{campusShortName(preview.campus.name)}</p></Card>
            <Card title="Forums affected" description="Identity is preserved"><p className="text-lg font-black text-[var(--app-text)]">{preview.families.map((forum) => forum.name).join(", ")}</p></Card>
            <Card title="Members" description="Eligible"><p className="text-3xl font-black text-[var(--app-text)]">{preview.promotable}</p></Card>
          </div>

          <Card title="Forum result" description="Each forum keeps its name. Only the academic level changes.">
            <div className="app-table-wrap">
              <table className="app-table min-w-[560px]">
                <thead>
                  <tr><th>Forum</th><th>Current</th><th>Result</th><th>Members</th><th>Family LC</th></tr>
                </thead>
                <tbody>
                  {preview.families.map((forum) => (
                    <tr key={forum.id}>
                      <td className="font-semibold text-[var(--app-text)]">{forum.name}</td>
                      <td>{forum.currentLevel}L</td>
                      <td className="font-semibold text-emerald-700">{forum.currentLevel}L → {forum.nextLevel}L</td>
                      <td>{forum.memberCount}</td>
                      <td className="text-[var(--app-text-muted)]">{forum.headName ?? "Vacant"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>

          <Card title="Member preview" description="Members advance with their forum. Family LCs are not skipped.">
            {preview.members.length === 0 ? <EmptyState message="No active members in the selected forum." /> : (
              <div className="app-table-wrap">
                <table className="app-table min-w-[620px]">
                  <thead>
                    <tr><th>Member</th><th>Current forum</th><th>Result</th></tr>
                  </thead>
                  <tbody>
                    {preview.members.map((member) => (
                      <tr key={member.id}>
                        <td className="font-medium text-[var(--app-text)]">{member.name}</td>
                        <td className="text-[var(--app-text-muted)]">{member.currentFamily ?? "No forum"}</td>
                        <td className="text-xs font-semibold text-emerald-700">{member.currentFamily} · {preview.fromLevel}L → {preview.toLevel}L</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>

          {preview.promotable > 0 ? (
            <Card title="Apply promotion" description="This updates member levels and the forum level. No forum is renamed or merged.">
              <form action={promoteForumAction} className="grid gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] xl:items-end">
                <input type="hidden" name="campusKey" value={preview.campus.key} />
                <input type="hidden" name="fromLevel" value={preview.fromLevel} />
                <input type="hidden" name="toLevel" value={preview.toLevel} />
                {familyId ? <input type="hidden" name="familyId" value={familyId} /> : null}
                <label className="field-label">
                  Reason
                  <input name="reason" required placeholder="Why is this forum moving?" className="field" />
                </label>
                <label className="field-label">
                  Type {FORUM_CONFIRMATION}
                  <input name="confirmation" required autoComplete="off" spellCheck={false} placeholder={FORUM_CONFIRMATION} className="field font-mono" />
                </label>
                <PendingButton label={`Promote ${preview.promotable} member(s)`} pendingLabel="Promoting…" />
              </form>
            </Card>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
