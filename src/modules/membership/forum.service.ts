import type { Prisma } from "@prisma/client";
import { createHash } from "node:crypto";
import { prisma } from "@/lib/db/client";
import { can, type Actor } from "@/lib/rbac/authorize";
import { recordAudit } from "@/modules/audit/audit.service";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { syncFamilyHeadTags } from "@/modules/tags/designation.service";

export const FORUM_CONFIRMATION = "PROMOTE FORUM";
export const FORUM_DEMOTION_CONFIRMATION = "DEMOTE FORUM";
export const FORUM_LEVELS = ["100", "200", "300", "400", "500"] as const;
export const INCOMING_FORUM_NAME = "Freshers";

export type ForumTransferDirection = "promote" | "demote";

export interface ForumPromotionInput {
  campusKey: string;
  fromLevel: string;
  toLevel: string;
  familyId?: string | null;
  /** Opaque token returned by preview; prevents applying a stale selection. */
  previewToken?: string | null;
}

interface ForumMember {
  id: string;
  name: string;
  currentFamily: string | null;
  skippedReason: string | null;
}

const FAMILY_INCLUDE = {
  identity: true,
  headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
  memberships: {
    where: {
      status: "ACTIVE",
      user: {
        status: "ACTIVE",
        isGraduate: false,
        anonymizedAt: null,
      },
    },
    include: { user: { select: { id: true, name: true, academicLevel: true } } },
  },
} satisfies Prisma.CampusFamilyInclude;

type ResolvedFamily = Prisma.CampusFamilyGetPayload<{ include: typeof FAMILY_INCLUDE }>;

/**
 * Stable fingerprint of every input that a preview describes. The apply step
 * recomputes it from the transaction's current rows so a preview cannot be
 * applied after another administrator changes the forum or its membership.
 */
export function forumTransferToken(params: {
  campusId: string;
  direction: ForumTransferDirection;
  fromLevel: string;
  toLevel: string;
  families: Array<{
    id: string;
    academicLevel: string;
    memberships: Array<{ user: { id: string } }>;
  }>;
}): string {
  const families = [...params.families]
    .sort((left, right) => left.id.localeCompare(right.id))
    .map((family) => ({
      id: family.id,
      level: family.academicLevel,
      members: [...family.memberships].map((membership) => membership.user.id).sort(),
    }));
  return createHash("sha256")
    .update(JSON.stringify({
      campusId: params.campusId,
      direction: params.direction,
      fromLevel: params.fromLevel,
      toLevel: params.toLevel,
      families,
    }))
    .digest("hex");
}

async function resolveForumTransfer(actor: Actor, input: ForumPromotionInput, direction: ForumTransferDirection) {
  const campusKey = input.campusKey.trim().toUpperCase();
  if (campusKey !== "GK" && campusKey !== "BOSSO") return { ok: false as const, reason: "CAMPUS_REQUIRED" };
  if (!FORUM_LEVELS.includes(input.fromLevel as (typeof FORUM_LEVELS)[number])) {
    return { ok: false as const, reason: "INVALID_FROM_LEVEL" };
  }
  if (!FORUM_LEVELS.includes(input.toLevel as (typeof FORUM_LEVELS)[number])) {
    return { ok: false as const, reason: "INVALID_TO_LEVEL" };
  }
  if (direction === "promote" && Number(input.toLevel) <= Number(input.fromLevel)) {
    return { ok: false as const, reason: "TARGET_MUST_BE_HIGHER" };
  }
  if (direction === "demote" && Number(input.toLevel) >= Number(input.fromLevel)) {
    return { ok: false as const, reason: "TARGET_MUST_BE_LOWER" };
  }

  const campus = await prisma.campus.findUnique({ where: { key: campusKey } });
  if (!campus) return { ok: false as const, reason: "CAMPUS_NOT_FOUND" };
  const scope = { campusId: campus.id };
  if (!can(actor, "members:manage", scope) || !can(actor, "families:reassign", scope)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }

  const familyFilter = input.familyId
    ? { id: input.familyId }
    : { academicLevel: input.fromLevel };
  const families: ResolvedFamily[] = await prisma.campusFamily.findMany({
    where: { campusId: campus.id, isActive: true, ...familyFilter },
    include: FAMILY_INCLUDE,
    orderBy: { identity: { name: "asc" } },
  });

  if (families.length === 0) return { ok: false as const, reason: "SOURCE_FORUM_NOT_FOUND" };
  if (input.familyId && families[0]?.academicLevel !== input.fromLevel) {
    return { ok: false as const, reason: "STATE_CHANGED" };
  }

  const eligibleFamilies = families.map((family) => ({
    ...family,
    memberships: family.memberships.filter((membership) => membership.user.academicLevel === input.fromLevel),
  }));

  const seen = new Set<string>();
  const members: ForumMember[] = [];
  for (const family of eligibleFamilies) {
    for (const membership of family.memberships) {
      if (seen.has(membership.user.id)) continue;
      seen.add(membership.user.id);
      members.push({
        id: membership.user.id,
        name: membership.user.name,
        currentFamily: family.identity.name,
        skippedReason: null,
      });
    }
  }
  members.sort((a, b) => a.name.localeCompare(b.name));

  return {
    ok: true as const,
    campus,
    families: eligibleFamilies,
    direction,
    fromLevel: input.fromLevel,
    toLevel: input.toLevel,
    members,
    previewToken: forumTransferToken({
      campusId: campus.id,
      direction,
      fromLevel: input.fromLevel,
      toLevel: input.toLevel,
      families: eligibleFamilies,
    }),
  };
}

function previewTransfer(
  resolved: Extract<Awaited<ReturnType<typeof resolveForumTransfer>>, { ok: true }>,
) {
  return {
    ok: true as const,
    action: resolved.direction,
    campus: { id: resolved.campus.id, key: resolved.campus.key, name: resolved.campus.name },
    fromLevel: resolved.fromLevel,
    toLevel: resolved.toLevel,
    previewToken: resolved.previewToken,
    families: resolved.families.map((family) => ({
      id: family.id,
      name: family.identity.name,
      currentLevel: family.academicLevel,
      nextLevel: resolved.toLevel,
      memberCount: family.memberships.length,
      headName: family.headTerms[0]?.user.name ?? null,
    })),
    members: resolved.members,
    memberCount: resolved.members.length,
    promotable: resolved.members.length,
    skipped: 0,
  };
}

export async function previewForumPromotion(actor: Actor, input: ForumPromotionInput) {
  const resolved = await resolveForumTransfer(actor, input, "promote");
  if (!resolved.ok) return resolved;
  return previewTransfer(resolved);
}

export async function previewForumDemotion(actor: Actor, input: ForumPromotionInput) {
  const resolved = await resolveForumTransfer(actor, input, "demote");
  if (!resolved.ok) return resolved;
  return previewTransfer(resolved);
}

async function ensureIncomingForum(tx: Prisma.TransactionClient, campusId: string) {
  const remaining = await tx.campusFamily.count({ where: { campusId, academicLevel: "100", isActive: true } });
  if (remaining > 0) return false;

  const identity = await tx.familyIdentity.upsert({
    where: { name: INCOMING_FORUM_NAME },
    update: { isPlaceholder: false },
    create: { name: INCOMING_FORUM_NAME, isPlaceholder: false },
  });
  await tx.campusFamily.upsert({
    where: { familyIdentityId_campusId: { familyIdentityId: identity.id, campusId } },
    update: { academicLevel: "100", isActive: true },
    create: { familyIdentityId: identity.id, campusId, academicLevel: "100" },
  });
  return true;
}

async function syncFamilyHeadDesignations(
  actor: Actor,
  families: Array<{ id: string; campusId: string; academicLevel: string }>,
  db: Prisma.TransactionClient,
) {
  for (const family of families) {
    const heads = await db.familyHeadTerm.findMany({ where: { familyId: family.id, endedAt: null } });
    for (const head of heads) {
      await syncFamilyHeadTags({
        userId: head.userId,
        familyId: family.id,
        campusId: family.campusId,
        familyLevel: family.academicLevel,
        assignedById: actorUserId(actor),
      }, db);
    }
  }
}

function isStateChanged(error: unknown): boolean {
  return error instanceof Error && error.message === "FORUM_STATE_CHANGED";
}

async function performForumTransfer(
  actor: Actor,
  input: ForumPromotionInput & { reason: string; confirmation: string },
  direction: ForumTransferDirection,
  confirmation: string,
) {
  if (!input.reason.trim()) return { ok: false as const, reason: "REASON_REQUIRED" };
  if (input.confirmation !== confirmation) return { ok: false as const, reason: "CONFIRMATION_REQUIRED" };

  const resolved = await resolveForumTransfer(actor, input, direction);
  if (!resolved.ok) return resolved;
  if (direction === "promote" && resolved.members.length === 0) {
    return { ok: false as const, reason: "NO_ELIGIBLE_MEMBERS" };
  }

  const familyBefore = resolved.families.map((family) => ({
    id: family.id,
    name: family.identity.name,
    level: family.academicLevel,
  }));
  const familyAfter = familyBefore.map((family) => ({ ...family, academicLevel: resolved.toLevel }));
  const familyIds = resolved.families.map((family) => family.id);
  const memberIds = resolved.members.map((member) => member.id);
  const expectedToken = input.previewToken?.trim() || resolved.previewToken;
  let incomingForumCreated = false;

  try {
    await prisma.$transaction(
      async (tx) => {
        const currentFamilies = await tx.campusFamily.findMany({
          where: { id: { in: familyIds }, campusId: resolved.campus.id, isActive: true },
          include: FAMILY_INCLUDE,
        });
        if (
          currentFamilies.length !== familyIds.length ||
          currentFamilies.some((family) => family.academicLevel !== resolved.fromLevel)
        ) {
          throw new Error("FORUM_STATE_CHANGED");
        }

        const currentEligibleFamilies = currentFamilies.map((family) => ({
          ...family,
          memberships: family.memberships.filter((membership) => membership.user.academicLevel === resolved.fromLevel),
        }));
        const currentToken = forumTransferToken({
          campusId: resolved.campus.id,
          direction,
          fromLevel: resolved.fromLevel,
          toLevel: resolved.toLevel,
          families: currentEligibleFamilies,
        });
        if (currentToken !== expectedToken) throw new Error("FORUM_STATE_CHANGED");

        if (memberIds.length > 0) {
          const membersUpdated = await tx.user.updateMany({
            where: {
              id: { in: memberIds },
              campusId: resolved.campus.id,
              academicLevel: resolved.fromLevel,
            },
            data: { academicLevel: resolved.toLevel },
          });
          if (membersUpdated.count !== memberIds.length) throw new Error("FORUM_STATE_CHANGED");
        }

        const familiesUpdated = await tx.campusFamily.updateMany({
          where: {
            id: { in: familyIds },
            campusId: resolved.campus.id,
            academicLevel: resolved.fromLevel,
            isActive: true,
          },
          data: { academicLevel: resolved.toLevel },
        });
        if (familiesUpdated.count !== familyIds.length) throw new Error("FORUM_STATE_CHANGED");

        if (direction === "promote" && resolved.fromLevel === "100") {
          incomingForumCreated = await ensureIncomingForum(tx, resolved.campus.id);
        }

        await syncFamilyHeadDesignations(
          actor,
          familyAfter.map((family) => ({ ...family, campusId: resolved.campus.id })),
          tx,
        );

        await recordAudit({
          ...actorAuditFields(actor),
          action: `forum.${direction}`,
          entityType: "Campus",
          entityId: resolved.campus.id,
          reason: input.reason.trim(),
          before: {
            level: resolved.fromLevel,
            families: familyBefore,
          },
          after: {
            level: resolved.toLevel,
            families: familyAfter,
            ...(direction === "promote"
              ? { promoted: resolved.members.length, incomingForumCreated }
              : { demoted: resolved.members.length }),
            sampleMemberIds: memberIds.slice(0, 20),
            operation: direction,
          },
          idempotencyKey: `forum.${direction}:${resolved.campus.id}:${expectedToken}`,
        }, tx);
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    if (isStateChanged(error)) return { ok: false as const, reason: "STATE_CHANGED" };
    console.error("[forum-transfer] transaction failed", error instanceof Error ? error.message : "unknown error");
    return { ok: false as const, reason: "TRANSACTION_FAILED" };
  }

  return {
    ok: true as const,
    moved: resolved.members.length,
    families: familyAfter,
    incomingForumCreated,
  };
}

export async function promoteForums(actor: Actor, input: ForumPromotionInput & { reason: string; confirmation: string }) {
  const result = await performForumTransfer(actor, input, "promote", FORUM_CONFIRMATION);
  if (!result.ok) return result;
  return {
    ok: true as const,
    promoted: result.moved,
    skipped: 0,
    families: result.families,
    incomingForumCreated: result.incomingForumCreated,
  };
}

export async function demoteForums(actor: Actor, input: ForumPromotionInput & { reason: string; confirmation: string }) {
  const result = await performForumTransfer(actor, input, "demote", FORUM_DEMOTION_CONFIRMATION);
  if (!result.ok) return result;
  return {
    ok: true as const,
    demoted: result.moved,
    skipped: 0,
    families: result.families,
  };
}

export type ForumTransferPreview = Awaited<ReturnType<typeof previewForumPromotion>>;
export type ForumTransferResult =
  | Awaited<ReturnType<typeof promoteForums>>
  | Awaited<ReturnType<typeof demoteForums>>;
