import { prisma } from "@/lib/db/client";
import { can, type Actor } from "@/lib/rbac/authorize";
import { recordAudit } from "@/modules/audit/audit.service";
import { actorAuditFields } from "@/lib/rbac/actor";

export const COHORT_CONFIRMATION = "PROMOTE COHORT";
export const COHORT_LEVELS = ["100", "200", "300", "400", "500"] as const;

export interface CohortInput {
  campusKey: string;
  fromLevel: string;
  toLevel: string;
}

interface CohortMember {
  id: string;
  name: string;
  currentFamily: string | null;
  skippedReason: string | null;
}

async function resolveCohort(actor: Actor, input: CohortInput) {
  const campusKey = input.campusKey.trim().toUpperCase();
  if (campusKey !== "GK" && campusKey !== "BOSSO") return { ok: false as const, reason: "CAMPUS_REQUIRED" };
  if (!COHORT_LEVELS.includes(input.fromLevel as (typeof COHORT_LEVELS)[number])) {
    return { ok: false as const, reason: "INVALID_FROM_LEVEL" };
  }
  if (!COHORT_LEVELS.includes(input.toLevel as (typeof COHORT_LEVELS)[number])) {
    return { ok: false as const, reason: "INVALID_TO_LEVEL" };
  }
  if (Number(input.toLevel) <= Number(input.fromLevel)) {
    return { ok: false as const, reason: "TARGET_MUST_BE_HIGHER" };
  }

  const campus = await prisma.campus.findUnique({ where: { key: campusKey } });
  if (!campus) return { ok: false as const, reason: "CAMPUS_NOT_FOUND" };
  const scope = { campusId: campus.id };
  if (!can(actor, "members:manage", scope) || !can(actor, "families:reassign", scope)) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }

  const target = await prisma.campusFamily.findFirst({
    where: { campusId: campus.id, isActive: true, identity: { level: input.toLevel } },
    include: { identity: true },
  });
  if (!target) return { ok: false as const, reason: "TARGET_FAMILY_NOT_FOUND" };
  if (target.identity.isPlaceholder) return { ok: false as const, reason: "TARGET_FAMILY_PLACEHOLDER" };

  const users = await prisma.user.findMany({
    where: {
      campusId: campus.id,
      academicLevel: input.fromLevel,
      status: "ACTIVE",
      isGraduate: false,
      anonymizedAt: null,
    },
    select: {
      id: true,
      name: true,
      familyMemberships: { where: { status: "ACTIVE" }, select: { family: { select: { identity: { select: { name: true } } } } } },
      familyHeadTerms: { where: { endedAt: null }, select: { id: true } },
    },
    orderBy: { name: "asc" },
  });

  const members: CohortMember[] = users.map((user) => ({
    id: user.id,
    name: user.name,
    currentFamily: user.familyMemberships[0]?.family.identity.name ?? null,
    skippedReason: user.familyHeadTerms.length > 0 ? "ACTIVE_FAMILY_HEAD" : null,
  }));

  return {
    ok: true as const,
    campus,
    targetFamily: target,
    fromLevel: input.fromLevel,
    toLevel: input.toLevel,
    members,
  };
}

export async function previewCohort(actor: Actor, input: CohortInput) {
  const resolved = await resolveCohort(actor, input);
  if (!resolved.ok) return resolved;
  return {
    ok: true as const,
    campus: { id: resolved.campus.id, key: resolved.campus.key, name: resolved.campus.name },
    targetFamily: { id: resolved.targetFamily.id, name: resolved.targetFamily.identity.name, level: resolved.targetFamily.identity.level },
    fromLevel: resolved.fromLevel,
    toLevel: resolved.toLevel,
    members: resolved.members,
    promotable: resolved.members.filter((member) => !member.skippedReason).length,
    skipped: resolved.members.filter((member) => member.skippedReason).length,
  };
}

export async function promoteCohort(
  actor: Actor,
  input: CohortInput & { reason: string; confirmation: string },
) {
  if (!input.reason.trim()) return { ok: false as const, reason: "REASON_REQUIRED" };
  if (input.confirmation !== COHORT_CONFIRMATION) return { ok: false as const, reason: "CONFIRMATION_REQUIRED" };
  const resolved = await resolveCohort(actor, input);
  if (!resolved.ok) return resolved;

  const promotable = resolved.members.filter((member) => !member.skippedReason);
  if (promotable.length === 0) return { ok: false as const, reason: "NO_ELIGIBLE_MEMBERS" };

  await prisma.$transaction(
    async (tx) => {
      for (const member of promotable) {
        await tx.familyMembership.updateMany({
          where: { userId: member.id, status: "ACTIVE", familyId: { not: resolved.targetFamily.id } },
          data: { status: "LEFT" },
        });
        await tx.familyMembership.upsert({
          where: { familyId_userId: { familyId: resolved.targetFamily.id, userId: member.id } },
          update: { status: "ACTIVE" },
          create: { familyId: resolved.targetFamily.id, userId: member.id, status: "ACTIVE" },
        });
        await tx.user.update({ where: { id: member.id }, data: { academicLevel: resolved.toLevel } });
      }
    },
    { timeout: 30_000 },
  );

  await recordAudit({
    ...actorAuditFields(actor),
    action: "cohort.promote",
    entityType: "Campus",
    entityId: resolved.campus.id,
    reason: input.reason.trim(),
    before: { level: resolved.fromLevel, family: "existing cohort families" },
    after: {
      level: resolved.toLevel,
      family: resolved.targetFamily.identity.name,
      promoted: promotable.length,
      skipped: resolved.members.length - promotable.length,
      sampleMemberIds: promotable.slice(0, 20).map((member) => member.id),
    },
  });

  return {
    ok: true as const,
    promoted: promotable.length,
    skipped: resolved.members.length - promotable.length,
    targetFamily: resolved.targetFamily.identity.name,
  };
}
