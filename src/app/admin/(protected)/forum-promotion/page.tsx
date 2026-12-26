import { getWorkspaceActor } from "@/lib/auth/workspace";
import { prisma } from "@/lib/db/client";
import { Card, Notice, PageHeader } from "@/components/ui";
import { can } from "@/lib/rbac/authorize";
import { CampusTabs } from "@/components/app/CampusTabs";
import { ForumTransferPanel } from "@/components/membership/ForumTransferPanel";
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
  CONFIRMATION_REQUIRED: "Type the confirmation phrase exactly.",
  NO_ELIGIBLE_MEMBERS: "No active members were found in the selected forum.",
  STATE_CHANGED: "The forum level changed while you were reviewing it. Try again.",
  TRANSACTION_FAILED: "The forum move could not be completed. Nothing was changed. Try again.",
  TARGET_MUST_BE_LOWER: "The target level must be lower than the current level.",
};

export default async function ForumsPage({
  searchParams,
}: {
  searchParams: Promise<{ campus?: string; direction?: string; from?: string; to?: string; family?: string; error?: string; promoted?: string; skipped?: string; forums?: string; incoming?: string }>;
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
  const levels = ["100", "200", "300", "400", "500"];
  const requestedDirection = params.direction === "demote" ? "demote" : "promote";
  const requestedFamilyId = (params.family ?? "").trim();
  const forums = selectedCampus ? await prisma.campusFamily.findMany({
    where: { campusId: selectedCampus.id, isActive: true },
    include: {
      identity: true,
      headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
      _count: { select: { memberships: { where: { status: "ACTIVE" } } } },
    },
    orderBy: [{ academicLevel: "asc" }, { identity: { name: "asc" } }],
  }) : [];
  const selectedForum = requestedFamilyId
    ? forums.find((forum) => forum.id === requestedFamilyId)
    : undefined;
  const forumSelectionError = requestedFamilyId && !selectedForum ? "SOURCE_FORUM_NOT_FOUND" : null;
  let direction: "promote" | "demote" = requestedDirection;
  if (selectedForum) {
    const level = Number(selectedForum.academicLevel);
    if (level >= 500) direction = "demote";
    else if (level <= 100) direction = "promote";
  }
  const requestedFrom = params.from && levels.includes(params.from) ? params.from : null;
  const fromLevel = selectedForum?.academicLevel ?? requestedFrom ?? (direction === "demote" ? "200" : "100");
  const requestedTo = params.to && levels.includes(params.to) ? params.to : null;
  const targetLevels = levels.filter((level) =>
    direction === "promote" ? Number(level) > Number(fromLevel) : Number(level) < Number(fromLevel),
  );
  const defaultTo = direction === "promote"
    ? String(Math.min(Number(fromLevel) + 100, 500))
    : String(Math.max(Number(fromLevel) - 100, 100));
  const toLevel = requestedTo && targetLevels.includes(requestedTo) ? requestedTo : defaultTo;
  const familyId = selectedForum?.id ?? "";
  const forumOptions = forums.map((forum) => ({
    id: forum.id,
    name: forum.identity.name,
    level: forum.academicLevel,
    memberCount: forum._count.memberships,
    headName: forum.headTerms[0]?.user.name ?? null,
  }));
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
        title="Forum movement"
        description="Promote or demote a forum and its members without changing forum identity."
      />

      {params.promoted ? (
        <Notice tone="success">
          Promoted {params.promoted} member(s) in {params.forums ?? "the selected forum"} from {fromLevel}L to {toLevel}L.
          {params.incoming === "1" ? " The incoming 100L forum, Freshers, is now available." : ""}
          {params.skipped && params.skipped !== "0" ? ` ${params.skipped} member(s) were skipped.` : ""}
        </Notice>
      ) : null}
      {forumSelectionError || params.error ? (
        <Notice tone="error">
          {ERROR_MESSAGES[forumSelectionError ?? params.error ?? ""] ?? `Promotion failed (${forumSelectionError ?? params.error}).`}
        </Notice>
      ) : null}

      <CampusTabs
        campuses={campusContext.campuses}
        selectedKey={selectedCampus?.key}
        basePath={`${base}/forum-promotion`}
        params={{ direction: params.direction, from: params.from, to: params.to, family: params.family }}
        canSwitch={campusContext.canSwitch}
        includeAll={actor.isSuperAdmin}
      />

      {globalDirectory ? (
        <Card title="Choose a campus forum" description="Select GK or Bosso above, or open a forum below. Promotion is always applied to one campus database at a time.">
          {overview.map(({ owner, forums }) => (
            <div key={owner.key} className="border-t border-[var(--app-border)] py-3 first:border-t-0 first:pt-0">
              <p className="text-sm font-semibold text-[var(--app-text)]">{owner.key} campus · {forums.length} active forum{forums.length === 1 ? "" : "s"}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {forums.map((forum) => {
                  const level = Number(forum.academicLevel);
                  const direction = level >= 500 ? "demote" : "promote";
                  const target = direction === "promote"
                    ? String(Math.min(level + 100, 500))
                    : String(Math.max(level - 100, 100));
                  return (
                    <a key={`${owner.key}:${forum.id}`} href={`${base}/forum-promotion?campus=${owner.key.toLowerCase()}&family=${forum.id}&from=${forum.academicLevel}&direction=${direction}&to=${target}`} className="rounded-lg border border-[var(--app-border)] px-2.5 py-1.5 text-xs text-[var(--app-text-secondary)] hover:bg-[var(--app-surface-muted)]">
                      {forum.identity.name} ({forum.academicLevel}L · {forum._count.memberships})
                    </a>
                  );
                })}
              </div>
            </div>
          ))}
        </Card>
      ) : null}

      {!globalDirectory && selectedCampus ? (
        <ForumTransferPanel
          key={`${campusKey}:${familyId}:${fromLevel}:${direction}:${toLevel}`}
          campusKey={campusKey}
          campusName={selectedCampus.name}
          forums={forumOptions}
          initialDirection={direction}
          initialFrom={fromLevel}
          initialTo={toLevel}
          initialFamilyId={familyId}
        />
      ) : null}
    </div>
  );
}
