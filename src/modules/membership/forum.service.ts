import type { Prisma } from "@prisma/client";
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
}

interface ForumMember {
  id: string;
  name: string;
  currentFamily: string | null;
  skippedReason: string | null;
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

  const families = await prisma.campusFamily.findMany({
    where: {
      campusId: campus.id,
      isActive: true,
      academicLevel: input.fromLevel,
      ...(input.familyId ? { id: input.familyId } : {}),
    },
    include: {
      identity: true,
      headTerms: { where: { endedAt: null }, include: { user: { select: { name: true } } } },
      memberships: {
        where: {
          status: "ACTIVE",
          user: {
            status: "ACTIVE",
            isGraduate: false,
            anonymizedAt: null,
            academicLevel: input.fromLevel,
          },
        },
        include: { user: { select: { id: true, name: true } } },
      },
    },
    orderBy: { identity: { name: "asc" } },
  });

  if (families.length === 0) return { ok: false as const, reason: "SOURCE_FORUM_NOT_FOUND" };

  const seen = new Set<string>();
  const members: ForumMember[] = [];
  for (const family of families) {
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
    families,
    direction,
    fromLevel: input.fromLevel,
    toLevel: input.toLevel,
    members,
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

async function syncFamilyHeadDesignations(actor: Actor, families: Array<{ id: string; campusId: string; academicLevel: string }>) {
  for (const family of families) {
    const heads = await prisma.familyHeadTerm.findMany({ where: { familyId: family.id, endedAt: null } });
    for (const head of heads) {
      await syncFamilyHeadTags({
        userId: head.userId,
        familyId: family.id,
        campusId: family.campusId,
        familyLevel: family.academicLevel,
        assignedById: actorUserId(actor),
      });
    }
  }
}

export async function promoteForums(actor: Actor, input: ForumPromotionInput & { reason: string; confirmation: string }) {
  if (!input.reason.trim()) return { ok: false as const, reason: "REASON_REQUIRED" };
  if (input.confirmation !== FORUM_CONFIRMATION) return { ok: false as const, reason: "CONFIRMATION_REQUIRED" };
  const resolved = await resolveForumTransfer(actor, input, "promote");
  if (!resolved.ok) return resolved;
  if (resolved.members.length === 0) return { ok: false as const, reason: "NO_ELIGIBLE_MEMBERS" };

  const familyBefore = resolved.families.map((family) => ({
    id: family.id,
    name: family.identity.name,
    level: family.academicLevel,
  }));
  let incomingForumCreated = false;

  try {
    await prisma.$transaction(
      async (tx) => {
        const familyIds = resolved.families.map((family) => family.id);
        const current = await tx.campusFamily.findMany({
          where: { id: { in: familyIds }, academicLevel: resolved.fromLevel },
          select: { id: true },
        });
        if (current.length !== familyIds.length) throw new Error("FORUM_STATE_CHANGED");
        const memberIds = resolved.members.map((member) => member.id);
        await tx.user.updateMany({ where: { id: { in: memberIds } }, data: { academicLevel: resolved.toLevel } });
        await tx.campusFamily.updateMany({
          where: { id: { in: familyIds } },
          data: { academicLevel: resolved.toLevel },
        });
        if (resolved.fromLevel === "100") {
          incomingForumCreated = await ensureIncomingForum(tx, resolved.campus.id);
        }
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "FORUM_STATE_CHANGED") {
      return { ok: false as const, reason: "STATE_CHANGED" };
    }
    throw error;
  }

  const familyAfter = familyBefore.map((family) => ({ ...family, academicLevel: resolved.toLevel }));
  await syncFamilyHeadDesignations(actor, familyAfter.map((family) => ({ ...family, campusId: resolved.campus.id })));

  await recordAudit({
    ...actorAuditFields(actor),
    action: "forum.promote",
    entityType: "Campus",
    entityId: resolved.campus.id,
    reason: input.reason.trim(),
    before: { level: resolved.fromLevel, families: familyBefore.map((family) => ({ ...family, academicLevel: family.level })) },
    after: {
      level: resolved.toLevel,
      families: familyAfter,
      promoted: resolved.members.length,
      incomingForumCreated,
      sampleMemberIds: resolved.members.slice(0, 20).map((member) => member.id),
    },
  });

  return {
    ok: true as const,
    promoted: resolved.members.length,
    skipped: 0,
    families: familyAfter,
    incomingForumCreated,
  };
}

export async function demoteForums(actor: Actor, input: ForumPromotionInput & { reason: string; confirmation: string }) {
  if (!input.reason.trim()) return { ok: false as const, reason: "REASON_REQUIRED" };
  if (input.confirmation !== FORUM_DEMOTION_CONFIRMATION) {
    return { ok: false as const, reason: "CONFIRMATION_REQUIRED" };
  }
  const resolved = await resolveForumTransfer(actor, input, "demote");
  if (!resolved.ok) return resolved;

  const familyBefore = resolved.families.map((family) => ({
    id: family.id,
    name: family.identity.name,
    level: family.academicLevel,
  }));

  try {
    await prisma.$transaction(
      async (tx) => {
        const familyIds = resolved.families.map((family) => family.id);
        const current = await tx.campusFamily.findMany({
          where: { id: { in: familyIds }, academicLevel: resolved.fromLevel },
          select: { id: true },
        });
        if (current.length !== familyIds.length) throw new Error("FORUM_STATE_CHANGED");
        const memberIds = resolved.members.map((member) => member.id);
        if (memberIds.length > 0) {
          await tx.user.updateMany({ where: { id: { in: memberIds } }, data: { academicLevel: resolved.toLevel } });
        }
        await tx.campusFamily.updateMany({
          where: { id: { in: familyIds } },
          data: { academicLevel: resolved.toLevel },
        });
      },
      { timeout: 30_000 },
    );
  } catch (error) {
    if (error instanceof Error && error.message === "FORUM_STATE_CHANGED") {
      return { ok: false as const, reason: "STATE_CHANGED" };
    }
    throw error;
  }

  const familyAfter = familyBefore.map((family) => ({ ...family, academicLevel: resolved.toLevel }));
  await syncFamilyHeadDesignations(actor, familyAfter.map((family) => ({ ...family, campusId: resolved.campus.id })));

  await recordAudit({
    ...actorAuditFields(actor),
    action: "forum.demote",
    entityType: "Campus",
    entityId: resolved.campus.id,
    reason: input.reason.trim(),
    before: { level: resolved.fromLevel, families: familyBefore.map((family) => ({ ...family, academicLevel: family.level })) },
    after: {
      level: resolved.toLevel,
      families: familyAfter,
      demoted: resolved.members.length,
      sampleMemberIds: resolved.members.slice(0, 20).map((member) => member.id),
    },
  });

  return {
    ok: true as const,
    demoted: resolved.members.length,
    skipped: 0,
    families: familyAfter,
  };
}

export type ForumTransferPreview = Awaited<ReturnType<typeof previewForumPromotion>>;
export type ForumTransferResult =
  | Awaited<ReturnType<typeof promoteForums>>
  | Awaited<ReturnType<typeof demoteForums>>;
