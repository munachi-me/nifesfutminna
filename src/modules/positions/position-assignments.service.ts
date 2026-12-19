import type { ExecutiveCategory as PrismaExecutiveCategory, ExecutiveAssignmentSource, Prisma, PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { can, canManageAdministrativeAssignments, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { DESIGNATION, DESIGNATION_NAMES } from "@/lib/rbac/designations";
import { assignTag, endTag } from "@/modules/tags/designation.service";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/services/notification.service";
import {
  EXECUTIVE_CATEGORY,
  assistantCategoryForGender,
  type AssistantCordCategory,
  type ExecutiveCategory,
} from "./position.types";
import {
  validatePositionAssignment,
  type ExistingPositionAssignment,
  type PositionCandidate,
  type PositionPolicyReason,
} from "./position.policy";

type Db = PrismaClient | Prisma.TransactionClient;
type SourceType = "CAMPUS_LEADERSHIP" | "UNIT_MEMBERSHIP" | "FAMILY_HEAD_TERM" | "FAMILY_MEMBERSHIP" | "ASSISTANT_CORD";

const POLICY_REASONS: PositionPolicyReason[] = [
  "MAIN_HOUSE_LIMIT",
  "MAIN_HOUSE_UNIT_CONFLICT",
  "UNIT_LIMIT",
  "FORUM_HEAD_LIMIT",
  "GENDER_MISMATCH",
  "CAMPUS_MISMATCH",
  "POSITION_OCCUPIED",
];

/** Maps the database trigger or a service policy error to a stable reason. */
export function positionPolicyReason(error: unknown): PositionPolicyReason | null {
  if (error instanceof PositionPolicyError) return error.reason;
  const message = error instanceof Error ? error.message : String(error);
  return POLICY_REASONS.find((reason) => message.includes(reason)) ?? null;
}

export class PositionPolicyError extends Error {
  readonly reason: PositionPolicyReason;
  readonly conflicts: ExistingPositionAssignment[];

  constructor(reason: PositionPolicyReason, conflicts: ExistingPositionAssignment[] = []) {
    super(reason);
    this.name = "PositionPolicyError";
    this.reason = reason;
    this.conflicts = conflicts;
  }
}

function sourceKey(sourceType: string, sourceId: string | null, category?: ExecutiveCategory): string {
  if (
    category === EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD ||
    category === EXECUTIVE_CATEGORY.ASSISTANT_SISTERS_CORD
  ) {
    return `${sourceType}:${category}`;
  }
  return `${sourceType}:${sourceId ?? "none"}`;
}

function toSnapshot(row: {
  id: string;
  category: string;
  title: string;
  campusId: string;
  unitId: string | null;
  familyId: string | null;
  countsAsMainHouse: boolean;
  isUnitHead: boolean;
  isUnitExco: boolean;
  isForumHead: boolean;
  isForumExco: boolean;
  isAssistantCord: boolean;
  genderEligibility: string | null;
  sourceType: string;
  sourceId: string | null;
}): ExistingPositionAssignment {
  return {
    id: row.id,
    category: row.category as ExecutiveCategory,
    title: row.title,
    campusId: row.campusId,
    unitId: row.unitId,
    familyId: row.familyId,
    countsAsMainHouse: row.countsAsMainHouse,
    isUnitHead: row.isUnitHead,
    isUnitExco: row.isUnitExco,
    isForumHead: row.isForumHead,
    isForumExco: row.isForumExco,
    isAssistantCord: row.isAssistantCord,
    genderEligibility: row.genderEligibility as "MALE" | "FEMALE" | null,
    sourceType: row.sourceType,
    sourceId: row.sourceId,
  };
}

/**
 * Returns every active position from the ledger, plus active legacy source
 * rows that have not yet been mirrored. The fallback keeps direct database
 * fixtures and older records safe while the migration and services converge.
 */
export async function getActivePositionAssignments(
  db: Db,
  userId: string,
  now: Date = new Date(),
): Promise<ExistingPositionAssignment[]> {
  const [ledger, leadership, unitMemberships, familyHeads, familyExecutives] = await Promise.all([
    db.executiveAssignment.findMany({
      where: {
        userId,
        status: "ACTIVE",
        startedAt: { lte: now },
        OR: [{ endedAt: null }, { endedAt: { gt: now } }],
      },
      orderBy: { startedAt: "asc" },
    }),
    db.leadershipAssignment.findMany({
      where: {
        userId,
        effectiveFrom: { lte: now },
        OR: [{ effectiveUntil: null }, { effectiveUntil: { gt: now } }],
      },
      include: { position: true },
      orderBy: { effectiveFrom: "asc" },
    }),
    db.unitMembership.findMany({
      where: { userId, status: "ACTIVE", role: { in: ["HEAD", "EXECUTIVE"] } },
      include: { unit: true },
      orderBy: { joinedAt: "asc" },
    }),
    db.familyHeadTerm.findMany({
      where: { userId, endedAt: null },
      include: { family: { include: { identity: true } } },
      orderBy: { startedAt: "asc" },
    }),
    db.familyMembership.findMany({
      where: { userId, status: "ACTIVE", role: "EXECUTIVE" },
      include: { family: { include: { identity: true } } },
      orderBy: { joinedAt: "asc" },
    }),
  ]);

  const seen = new Set<string>();
  const result: ExistingPositionAssignment[] = [];
  for (const row of ledger) {
    seen.add(sourceKey(row.sourceType, row.sourceId, row.category as ExecutiveCategory));
    result.push(toSnapshot(row));
  }

  for (const row of leadership) {
    const key = sourceKey("CAMPUS_LEADERSHIP", row.id);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: `legacy-campus-${row.id}`,
      category: row.position.category as ExecutiveCategory,
      title: row.position.title,
      campusId: row.position.campusId,
      unitId: null,
      familyId: null,
      countsAsMainHouse: row.position.countsAsMainHouse,
      isUnitHead: false,
      isUnitExco: false,
      isForumHead: false,
      isForumExco: false,
      isAssistantCord: false,
      genderEligibility: row.position.genderEligibility as "MALE" | "FEMALE" | null,
      sourceType: "CAMPUS_LEADERSHIP",
      sourceId: row.id,
    });
  }

  for (const row of unitMemberships) {
    const key = sourceKey("UNIT_MEMBERSHIP", row.id);
    if (seen.has(key)) continue;
    seen.add(key);
    const isHead = row.role === "HEAD";
    result.push({
      id: `legacy-unit-${row.id}`,
      category: isHead ? EXECUTIVE_CATEGORY.UNIT_HEAD : EXECUTIVE_CATEGORY.UNIT_EXCO,
      title: isHead ? row.unit.headDesignation : row.positionTitle?.trim() || `${row.unit.name} Unit Exco`,
      campusId: row.unit.campusId,
      unitId: row.unitId,
      familyId: null,
      countsAsMainHouse: isHead && row.unit.headCountsAsMainHouse,
      isUnitHead: isHead,
      isUnitExco: !isHead,
      isForumHead: false,
      isForumExco: false,
      isAssistantCord: false,
      genderEligibility: null,
      sourceType: "UNIT_MEMBERSHIP",
      sourceId: row.id,
    });
  }

  for (const row of familyHeads) {
    const key = sourceKey("FAMILY_HEAD_TERM", row.id);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: `legacy-family-head-${row.id}`,
      category: row.family.headCategory as ExecutiveCategory,
      title: `${row.family.identity.name} Family LC`,
      campusId: row.family.campusId,
      unitId: null,
      familyId: row.familyId,
      countsAsMainHouse: false,
      isUnitHead: false,
      isUnitExco: false,
      isForumHead: true,
      isForumExco: false,
      isAssistantCord: false,
      genderEligibility: null,
      sourceType: "FAMILY_HEAD_TERM",
      sourceId: row.id,
    });
  }

  for (const row of familyExecutives) {
    const key = sourceKey("FAMILY_MEMBERSHIP", row.id);
    if (seen.has(key)) continue;
    seen.add(key);
    result.push({
      id: `legacy-family-exec-${row.id}`,
      category: (row.positionCategory as ExecutiveCategory | null) ?? EXECUTIVE_CATEGORY.FORUM_EXCO,
      title: row.positionTitle?.trim() || `${row.family.identity.name} Family Exco`,
      campusId: row.family.campusId,
      unitId: null,
      familyId: row.familyId,
      countsAsMainHouse: false,
      isUnitHead: false,
      isUnitExco: false,
      isForumHead: false,
      isForumExco: true,
      isAssistantCord: false,
      genderEligibility: null,
      sourceType: "FAMILY_MEMBERSHIP",
      sourceId: row.id,
    });
  }

  return result;
}

export async function assertPositionAssignmentAllowed(params: {
  db: Db;
  userId: string;
  proposed: PositionCandidate;
  member: { gender?: "MALE" | "FEMALE" | null; campusId?: string | null };
  ignoreAssignmentId?: string | null;
  ignoreSource?: { sourceType: string; sourceId: string | null } | null;
}): Promise<ExistingPositionAssignment[]> {
  // Serialize assignment decisions for one member. The database trigger is the
  // final guard if a caller bypasses this service.
  await params.db.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${params.userId} FOR UPDATE`;
  const existing = await getActivePositionAssignments(params.db, params.userId);
  const result = validatePositionAssignment({
    existing,
    proposed: params.proposed,
    member: params.member,
    ignoreAssignmentId: params.ignoreAssignmentId,
    ignoreSource: params.ignoreSource,
  });
  if (!result.ok) throw new PositionPolicyError(result.reason!, result.conflicts);
  return existing;
}

export async function recordExecutiveAssignment(
  db: Db,
  params: {
    userId: string;
    candidate: PositionCandidate;
    positionKey: string;
    assignedById?: string | null;
    reason?: string | null;
    sourceType: SourceType;
    sourceId?: string | null;
  },
) {
  const where: Prisma.ExecutiveAssignmentWhereInput = {
    userId: params.userId,
    sourceType: params.sourceType as ExecutiveAssignmentSource,
    status: "ACTIVE",
  };
  if (params.sourceId) where.sourceId = params.sourceId;
  else where.category = params.candidate.category as PrismaExecutiveCategory;
  const existing = await db.executiveAssignment.findFirst({ where });
  const data: Prisma.ExecutiveAssignmentUncheckedCreateInput = {
    userId: params.userId,
    category: params.candidate.category as PrismaExecutiveCategory,
    title: params.candidate.title,
    campusId: params.candidate.campusId,
    unitId: params.candidate.unitId ?? null,
    familyId: params.candidate.familyId ?? null,
    positionKey: params.positionKey,
    countsAsMainHouse: params.candidate.countsAsMainHouse,
    isUnitHead: params.candidate.isUnitHead,
    isUnitExco: params.candidate.isUnitExco,
    isForumHead: params.candidate.isForumHead,
    isForumExco: params.candidate.isForumExco,
    isAssistantCord: params.candidate.isAssistantCord,
    genderEligibility: params.candidate.genderEligibility ?? null,
    assignedById: params.assignedById ?? null,
    reason: params.reason ?? null,
    sourceType: params.sourceType as ExecutiveAssignmentSource,
    sourceId: params.sourceId ?? null,
  };
  if (existing) {
    return db.executiveAssignment.update({ where: { id: existing.id }, data });
  }
  return db.executiveAssignment.create({ data });
}

export async function endExecutiveAssignment(
  db: Db,
  filter: {
    userId?: string;
    sourceType?: SourceType;
    sourceId?: string | null;
    category?: ExecutiveCategory;
    campusId?: string;
    unitId?: string | null;
    familyId?: string | null;
  },
  endedAt: Date = new Date(),
) {
  return db.executiveAssignment.updateMany({
    where: {
      ...filter,
      category: filter.category as PrismaExecutiveCategory | undefined,
      sourceType: filter.sourceType as ExecutiveAssignmentSource | undefined,
      status: "ACTIVE",
      endedAt: null,
    },
    data: { status: "ENDED", endedAt },
  });
}

export async function endExecutiveAssignmentForSource(
  db: Db,
  sourceType: Exclude<SourceType, "ASSISTANT_CORD">,
  sourceId: string,
  endedAt: Date = new Date(),
) {
  return endExecutiveAssignment(db, { sourceType, sourceId }, endedAt);
}

export async function listMemberExecutiveAssignments(userId: string) {
  return prisma.executiveAssignment.findMany({
    where: { userId },
    include: {
      campus: { select: { key: true } },
      unit: { select: { name: true } },
      family: { select: { identity: { select: { name: true } } } },
      assignedBy: { select: { name: true } },
    },
    orderBy: [{ status: "asc" }, { startedAt: "desc" }],
  });
}

export async function listActiveAssistantCordAssignments(userId: string) {
  return prisma.executiveAssignment.findMany({
    where: {
      userId,
      status: "ACTIVE",
      category: { in: ["ASSISTANT_BROTHERS_CORD", "ASSISTANT_SISTERS_CORD"] },
    },
    orderBy: { startedAt: "asc" },
  });
}

export async function listAssistantCordHolders(campusId: string, category: AssistantCordCategory) {
  return prisma.executiveAssignment.findMany({
    where: { campusId, category, status: "ACTIVE" },
    include: { user: { select: { id: true, name: true, gender: true } } },
    orderBy: { startedAt: "asc" },
  });
}

export async function assignAssistantCord(params: {
  actor: Actor;
  campusId: string;
  userId: string;
  category: AssistantCordCategory;
  reason?: string;
  replace?: boolean;
}) {
  if (!can(params.actor, "leadership:manage", { campusId: params.campusId })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  if (!canManageAdministrativeAssignments(params.actor, params.campusId)) {
    return { ok: false as const, reason: "ASSIGNMENT_FORBIDDEN" };
  }
  const user = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };
  if (user.status !== "ACTIVE") return { ok: false as const, reason: "INACTIVE_MEMBER" };
  if (user.campusId !== params.campusId) return { ok: false as const, reason: "CAMPUS_MISMATCH" };

  const expectedGender = params.category === EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD ? "MALE" : "FEMALE";
  if (user.gender !== expectedGender) return { ok: false as const, reason: "GENDER_MISMATCH" };
  if (assistantCategoryForGender(expectedGender) !== params.category) {
    return { ok: false as const, reason: "INVALID_POSITION" };
  }

  const currentHolders = await prisma.executiveAssignment.findMany({
    where: {
      campusId: params.campusId,
      category: params.category,
      status: "ACTIVE",
      userId: { not: params.userId },
    },
  });
  if (currentHolders.length > 0 && !params.replace) {
    return { ok: false as const, reason: "POSITION_OCCUPIED" };
  }

  const tagKey =
    params.category === EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD
      ? DESIGNATION.ASSISTANT_BROTHERS_CORD
      : DESIGNATION.ASSISTANT_SISTERS_CORD;
  const title = DESIGNATION_NAMES[tagKey];
  const candidate: PositionCandidate = {
    category: params.category,
    title,
    campusId: params.campusId,
    unitId: null,
    familyId: null,
    countsAsMainHouse: false,
    isUnitHead: false,
    isUnitExco: false,
    isForumHead: false,
    isForumExco: false,
    isAssistantCord: true,
    genderEligibility: expectedGender,
    sourceType: "ASSISTANT_CORD",
    sourceId: null,
  };

  try {
    await prisma.$transaction(async (tx) => {
      await assertPositionAssignmentAllowed({
        db: tx,
        userId: params.userId,
        proposed: candidate,
        member: user,
      });
      for (const holder of currentHolders) {
        await endExecutiveAssignment(tx, {
          userId: holder.userId,
          campusId: params.campusId,
          category: params.category,
        });
      }
      await recordExecutiveAssignment(tx, {
        userId: params.userId,
        candidate,
        positionKey: params.category,
        assignedById: actorUserId(params.actor),
        reason: params.reason,
        sourceType: "ASSISTANT_CORD",
      });
    });
  } catch (error) {
    const policyReason = positionPolicyReason(error);
    if (policyReason) return { ok: false as const, reason: policyReason };
    if ((error as { code?: string }).code === "P2002") return { ok: false as const, reason: "POSITION_OCCUPIED" };
    throw error;
  }

  await assignTag({
    userId: params.userId,
    key: tagKey,
    scope: { campusId: params.campusId },
    assignedById: actorUserId(params.actor),
  });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "assistant_cord.assign",
    entityType: "User",
    entityId: params.userId,
    after: { category: params.category, campusId: params.campusId },
    reason: params.reason ?? "Assistant Cord appointment",
  });
  await notify({
    userId: params.userId,
    title: "Assistant Cord appointment",
    body: `You are now ${title}. This designation does not grant the full Cord administrative permissions.`,
    category: "MEMBERSHIP",
    link: "/profile",
    email: true,
  }).catch(() => undefined);
  return { ok: true as const, label: title };
}

export async function removeAssistantCord(params: {
  actor: Actor;
  campusId: string;
  userId: string;
  category: AssistantCordCategory;
  reason: string;
}) {
  if (!can(params.actor, "leadership:manage", { campusId: params.campusId })) {
    return { ok: false as const, reason: "FORBIDDEN" };
  }
  if (!canManageAdministrativeAssignments(params.actor, params.campusId)) {
    return { ok: false as const, reason: "ASSIGNMENT_FORBIDDEN" };
  }
  const active = await prisma.executiveAssignment.findFirst({
    where: {
      userId: params.userId,
      campusId: params.campusId,
      category: params.category,
      status: "ACTIVE",
    },
  });
  if (!active) return { ok: false as const, reason: "NOT_FOUND" };

  await prisma.$transaction(async (tx) => {
    await endExecutiveAssignment(tx, {
      sourceType: "ASSISTANT_CORD",
      category: params.category,
      userId: params.userId,
      campusId: params.campusId,
    });
  });
  const tagKey =
    params.category === EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD
      ? DESIGNATION.ASSISTANT_BROTHERS_CORD
      : DESIGNATION.ASSISTANT_SISTERS_CORD;
  await endTag({ userId: params.userId, key: tagKey, scope: { campusId: params.campusId } });
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "assistant_cord.remove",
    entityType: "User",
    entityId: params.userId,
    before: { category: params.category, campusId: params.campusId },
    reason: params.reason,
  });
  return { ok: true as const };
}
