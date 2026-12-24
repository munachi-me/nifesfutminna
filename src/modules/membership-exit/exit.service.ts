import { Prisma, type PrismaClient } from "@prisma/client";
import { prisma } from "@/lib/db/client";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { runWithCampus } from "@/lib/db/campus-context";
import { can, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields, actorUserId } from "@/lib/rbac/actor";
import { recordAudit } from "@/modules/audit/audit.service";
import { endExecutiveAssignment, endExecutiveAssignmentForSource } from "@/modules/positions/position-assignments.service";
import { notify, notifyMany } from "@/modules/notifications/services/notification.service";
import { removeFamilyExecutiveTag, removeUnitExecutiveTag } from "@/modules/tags/designation.service";
import { revokeAnnouncementExcoForScope } from "@/modules/membership/announcement-exco.service";

export type MembershipExitType = "UNIT" | "FAMILY" | "DCG";
export type MembershipExitDecision = "APPROVED" | "DECLINED";

const EXIT_INCLUDE = {
  user: { select: { id: true, name: true, email: true, academicLevel: true, photoFileId: true } },
  decidedBy: { select: { id: true, name: true } },
  campus: { select: { id: true, key: true, name: true } },
  unit: { select: { id: true, name: true, headDesignation: true } },
  family: { select: { id: true, academicLevel: true, identity: { select: { name: true } } } },
  dcgGroup: { select: { id: true, name: true } },
} satisfies Prisma.MembershipExitRequestInclude;

export type ExitRequestWithRelations = Prisma.MembershipExitRequestGetPayload<{ include: typeof EXIT_INCLUDE }>;
export type ExitRequestWithCampusKey = { campusKey: CampusKey; request: ExitRequestWithRelations };

export type ExitResult = { ok: true; requestId: string } | { ok: false; reason: string };

export function exitGroupLabel(request: Pick<ExitRequestWithRelations, "membershipType" | "unit" | "family" | "dcgGroup">): string {
  if (request.membershipType === "UNIT") return request.unit?.name ?? "Unit";
  if (request.membershipType === "FAMILY") return request.family ? `${request.family.identity.name} (${request.family.academicLevel}L)` : "Forum";
  return request.dcgGroup?.name ?? "DCG cell";
}

export function canReviewExit(
  actor: Actor | null | undefined,
  request: Pick<ExitRequestWithRelations, "userId" | "membershipType" | "campusId" | "unitId" | "familyId" | "dcgGroupId">,
): boolean {
  if (!actor || actor.status !== "ACTIVE") return false;
  if (request.userId === actor.id) return false;
  if (actor.isSuperAdmin) return true;
  const scope = {
    campusId: request.campusId,
    unitId: request.unitId,
    familyId: request.familyId,
    dcgGroupId: request.dcgGroupId,
  };
  if (request.membershipType === "UNIT") return can(actor, "units:membership.decide", scope);
  if (request.membershipType === "FAMILY") return can(actor, "families:membership.decide", scope);
  return can(actor, "dcg:membership.decide", scope);
}

function isUniqueViolation(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

async function memberCampus(actor: Actor): Promise<{ key: CampusKey; db: PrismaClient }> {
  if (actor.campusKey) return { key: actor.campusKey, db: prisma };
  const campus = actor.campusId
    ? await prisma.campus.findUnique({ where: { id: actor.campusId }, select: { key: true } })
    : null;
  const key = normalizeCampusKey(campus?.key) ?? "GK";
  return { key, db: prisma };
}

async function findRequest(id: string): Promise<{ key: CampusKey; db: PrismaClient; request: ExitRequestWithRelations } | null> {
  const request = await prisma.membershipExitRequest.findUnique({ where: { id }, include: EXIT_INCLUDE });
  if (!request) return null;
  return { key: normalizeCampusKey(request.campus?.key) ?? "GK", db: prisma, request };
}

async function reviewerIds(
  db: PrismaClient,
  request: Pick<ExitRequestWithRelations, "campusId" | "membershipType" | "unitId" | "familyId" | "dcgGroupId" | "userId">,
): Promise<string[]> {
  const permission = request.membershipType === "UNIT"
    ? "units:membership.decide"
    : request.membershipType === "FAMILY"
      ? "families:membership.decide"
      : "dcg:membership.decide";
  const scopeFilter = request.membershipType === "UNIT"
    ? [{ scopeType: "UNIT" as const, unitId: request.unitId }, { scopeType: "CAMPUS" as const, campusId: request.campusId }]
    : request.membershipType === "FAMILY"
      ? [{ scopeType: "FAMILY" as const, familyId: request.familyId }, { scopeType: "CAMPUS" as const, campusId: request.campusId }]
      : [{ scopeType: "DCG" as const, dcgGroupId: request.dcgGroupId }, { scopeType: "CAMPUS" as const, campusId: request.campusId }];
  const rows = await db.roleAssignment.findMany({
    where: {
      effectiveUntil: null,
      OR: [...scopeFilter, { scopeType: "SYSTEM" as const }],
      role: { rolePerms: { some: { permission: { key: permission } } } },
    },
    select: { userId: true },
  });
  return [...new Set(rows.map((row) => row.userId).filter((id) => id !== request.userId))];
}

async function notifyReviewers(key: CampusKey, request: ExitRequestWithRelations): Promise<void> {
  const userIds = await reviewerIds(prisma, request);
  if (userIds.length === 0) return;
  await runWithCampus(key, () => notifyMany({
    userIds,
    title: `New ${request.membershipType.toLowerCase()} exit request`,
    body: `${request.user.name} requested to leave ${exitGroupLabel(request)}. Review it in Applications.`,
    category: "MEMBERSHIP",
    context: "ADMIN",
    scope: request.membershipType === "UNIT"
      ? { type: "UNIT", id: request.unitId, campusId: request.campusId }
      : request.membershipType === "FAMILY"
        ? { type: "FAMILY", id: request.familyId, campusId: request.campusId }
        : { type: "DCG", id: request.dcgGroupId, campusId: request.campusId },
    link: "/admin/applications",
    dedupeKey: (userId) => `membership-exit-request:${request.id}:${userId}`,
  }));
}

function auditData(
  actor: Actor,
  action: string,
  entityType: string,
  entityId: string,
  before?: unknown,
  after?: unknown,
  reason?: string,
) {
  return {
    ...actorAuditFields(actor),
    action,
    entityType,
    entityId,
    before: before === undefined ? undefined : (before as Prisma.InputJsonValue),
    after: after === undefined ? undefined : (after as Prisma.InputJsonValue),
    reason,
  };
}

export async function requestMembershipExit(
  actor: Actor,
  input: { membershipType: MembershipExitType; membershipId: string; reason?: string },
): Promise<ExitResult> {
  if (actor.status !== "ACTIVE") return { ok: false, reason: "INACTIVE_ACCOUNT" };
  const { key, db } = await memberCampus(actor);

  let campusId: string;
  let unitId: string | null = null;
  let familyId: string | null = null;
  let dcgGroupId: string | null = null;
  let role: string | null = null;
  let membershipStatus: string;

  if (input.membershipType === "UNIT") {
    const membership = await db.unitMembership.findUnique({
      where: { id: input.membershipId },
      include: { unit: { select: { id: true, campusId: true, isActive: true, name: true } } },
    });
    if (!membership || membership.userId !== actor.id) return { ok: false, reason: "NOT_FOUND" };
    if (membership.status !== "ACTIVE") return { ok: false, reason: "NOT_ACTIVE" };
    if (membership.role === "HEAD") return { ok: false, reason: "HEAD_MUST_BE_REPLACED" };
    if (!membership.unit.isActive) return { ok: false, reason: "GROUP_INACTIVE" };
    if (membership.unit.campusId !== actor.campusId) return { ok: false, reason: "CAMPUS_MISMATCH" };
    campusId = membership.unit.campusId;
    unitId = membership.unitId;
    role = membership.role;
    membershipStatus = membership.status;
  } else if (input.membershipType === "FAMILY") {
    const membership = await db.familyMembership.findUnique({
      where: { id: input.membershipId },
      include: { family: { select: { id: true, campusId: true, isActive: true, identity: { select: { name: true } }, academicLevel: true } } },
    });
    if (!membership || membership.userId !== actor.id) return { ok: false, reason: "NOT_FOUND" };
    if (membership.status !== "ACTIVE") return { ok: false, reason: "NOT_ACTIVE" };
    const headTerm = await db.familyHeadTerm.findFirst({ where: { familyId: membership.familyId, userId: actor.id, endedAt: null } });
    if (membership.role === "HEAD" || headTerm) return { ok: false, reason: "HEAD_MUST_BE_REPLACED" };
    if (!membership.family.isActive) return { ok: false, reason: "GROUP_INACTIVE" };
    if (membership.family.campusId !== actor.campusId) return { ok: false, reason: "CAMPUS_MISMATCH" };
    campusId = membership.family.campusId;
    familyId = membership.familyId;
    role = membership.role;
    membershipStatus = membership.status;
  } else {
    const membership = await db.dcgMembership.findUnique({
      where: { id: input.membershipId },
      include: { dcgGroup: { select: { id: true, campusId: true, isActive: true, name: true } } },
    });
    if (!membership || membership.userId !== actor.id) return { ok: false, reason: "NOT_FOUND" };
    if (membership.status !== "ACTIVE") return { ok: false, reason: "NOT_ACTIVE" };
    if (!membership.dcgGroup.isActive) return { ok: false, reason: "GROUP_INACTIVE" };
    if (membership.dcgGroup.campusId !== actor.campusId) return { ok: false, reason: "CAMPUS_MISMATCH" };
    campusId = membership.dcgGroup.campusId;
    dcgGroupId = membership.dcgGroupId;
    membershipStatus = membership.status;
  }

  const pending = await db.membershipExitRequest.findFirst({
    where: { membershipType: input.membershipType, membershipId: input.membershipId, status: "PENDING" },
    select: { id: true },
  });
  if (pending) return { ok: false, reason: "DUPLICATE_PENDING" };

  let requestId: string;
  try {
    const request = await db.membershipExitRequest.create({
      data: {
        membershipType: input.membershipType,
        membershipId: input.membershipId,
        userId: actor.id,
        campusId,
        unitId,
        familyId,
        dcgGroupId,
        reason: input.reason?.trim() || null,
      },
    });
    requestId = request.id;
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: "DUPLICATE_PENDING" };
    throw error;
  }

  await runWithCampus(key, () => recordAudit(auditData(
    actor,
    "membership.exit.request",
    "MembershipExitRequest",
    requestId,
    undefined,
    { membershipType: input.membershipType, membershipId: input.membershipId, role, membershipStatus },
    input.reason,
  )));

  const created = await db.membershipExitRequest.findUnique({ where: { id: requestId }, include: EXIT_INCLUDE });
  if (created) await notifyReviewers(key, created);
  return { ok: true, requestId };
}

export async function withdrawMembershipExit(actor: Actor, requestId: string): Promise<ExitResult> {
  const found = await findRequest(requestId);
  if (!found) return { ok: false, reason: "NOT_FOUND" };
  if (found.request.userId !== actor.id) return { ok: false, reason: "FORBIDDEN" };
  if (found.request.status !== "PENDING") return { ok: false, reason: "ALREADY_DECIDED" };

  const result = await found.db.membershipExitRequest.updateMany({
    where: { id: requestId, userId: actor.id, status: "PENDING" },
    data: { status: "WITHDRAWN" },
  });
  if (result.count === 0) return { ok: false, reason: "ALREADY_DECIDED" };

  await runWithCampus(found.key, () => recordAudit(auditData(
    actor,
    "membership.exit.withdraw",
    "MembershipExitRequest",
    requestId,
    { status: "PENDING" },
    { status: "WITHDRAWN" },
  )));
  return { ok: true, requestId };
}

export async function decideMembershipExit(params: {
  actor: Actor;
  requestId: string;
  decision: MembershipExitDecision;
  reason?: string;
}): Promise<ExitResult> {
  const found = await findRequest(params.requestId);
  if (!found) return { ok: false, reason: "NOT_FOUND" };
  if (!canReviewExit(params.actor, found.request)) {
    return { ok: false, reason: found.request.userId === params.actor.id ? "SELF_DECISION" : "FORBIDDEN" };
  }
  if (found.request.status !== "PENDING") return { ok: false, reason: "ALREADY_DECIDED" };

  const now = new Date();
  const decisionReason = params.reason?.trim() || null;
  let membershipEnded = false;

  try {
    await runWithCampus(found.key, () => found.db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "MembershipExitRequest" WHERE "id" = ${params.requestId} FOR UPDATE`;
      const current = await tx.membershipExitRequest.findUnique({ where: { id: params.requestId } });
      if (!current || current.status !== "PENDING") throw new Error("ALREADY_DECIDED");

      if (params.decision === "APPROVED") {
        if (current.membershipType === "UNIT") {
          const rows = await tx.$queryRaw<{ status: string }[]>`
            SELECT "status"::text AS "status" FROM "UnitMembership" WHERE "id" = ${current.membershipId} FOR UPDATE
          `;
          if (rows[0]?.status === "ACTIVE") {
            await tx.unitMembership.update({
              where: { id: current.membershipId },
              data: { status: "LEFT", suspendedAt: now, suspendedById: actorUserId(params.actor), positionTitle: null },
            });
            await tx.userTag.updateMany({
              where: { userId: current.userId, unitId: current.unitId, effectiveUntil: null },
              data: { effectiveUntil: now },
            });
            await endExecutiveAssignmentForSource(tx, "UNIT_MEMBERSHIP", current.membershipId);
            membershipEnded = true;
          }
        } else if (current.membershipType === "FAMILY") {
          const rows = await tx.$queryRaw<{ status: string }[]>`
            SELECT "status"::text AS "status" FROM "FamilyMembership" WHERE "id" = ${current.membershipId} FOR UPDATE
          `;
          if (rows[0]?.status === "ACTIVE") {
            await tx.familyMembership.update({
              where: { id: current.membershipId },
              data: { status: "LEFT", suspendedAt: now, suspendedById: actorUserId(params.actor), positionTitle: null },
            });
            await tx.userTag.updateMany({
              where: { userId: current.userId, familyId: current.familyId, effectiveUntil: null },
              data: { effectiveUntil: now },
            });
            await endExecutiveAssignmentForSource(tx, "FAMILY_MEMBERSHIP", current.membershipId);
            await tx.familyHeadTerm.updateMany({
              where: {
                userId: current.userId,
                ...(current.familyId ? { familyId: current.familyId } : {}),
                endedAt: null,
              },
              data: { endedAt: now },
            });
            await endExecutiveAssignment(tx, {
              userId: current.userId,
              ...(current.familyId ? { familyId: current.familyId } : {}),
              sourceType: "FAMILY_HEAD_TERM",
            }, now);
            membershipEnded = true;
          }
        } else {
          const rows = await tx.$queryRaw<{ status: string }[]>`
            SELECT "status"::text AS "status" FROM "DcgMembership" WHERE "id" = ${current.membershipId} FOR UPDATE
          `;
          if (rows[0]?.status === "ACTIVE") {
            await tx.dcgMembership.update({
              where: { id: current.membershipId },
              data: { status: "REMOVED", decidedAt: now, decidedById: actorUserId(params.actor), reviewRequired: false },
            });
            await tx.dcgFacilitatorAssignment.updateMany({
              where: { dcgGroupId: current.dcgGroupId ?? "none", userId: current.userId, endedAt: null },
              data: { endedAt: now },
            });
            const facilitatorRole = await tx.role.findUnique({ where: { key: "DCG_FACILITATOR" }, select: { id: true } });
            if (facilitatorRole) {
              await tx.roleAssignment.updateMany({
                where: {
                  userId: current.userId,
                  roleId: facilitatorRole.id,
                  scopeType: "DCG",
                  dcgGroupId: current.dcgGroupId ?? "none",
                  effectiveUntil: null,
                },
                data: { effectiveUntil: now },
              });
            }
            membershipEnded = true;
          }
        }
      }

      await tx.membershipExitRequest.update({
        where: { id: current.id },
        data: {
          status: params.decision,
          decisionReason,
          decidedById: actorUserId(params.actor),
          decidedAt: now,
        },
      });

      await tx.auditLog.create({ data: auditData(
        params.actor,
        `membership.exit.${params.decision.toLowerCase()}`,
        "MembershipExitRequest",
        current.id,
        { status: "PENDING" },
        { status: params.decision, membershipEnded },
        decisionReason ?? undefined,
      ) });
      if (params.decision === "APPROVED" && membershipEnded) {
        await tx.auditLog.create({ data: auditData(
          params.actor,
          `membership.${current.membershipType.toLowerCase()}.exit_approved`,
          current.membershipType === "UNIT" ? "UnitMembership" : current.membershipType === "FAMILY" ? "FamilyMembership" : "DcgMembership",
          current.membershipId,
          { status: "ACTIVE" },
          { status: current.membershipType === "DCG" ? "REMOVED" : "LEFT" },
          decisionReason ?? undefined,
        ) });
      }
    }));
  } catch (error) {
    if (error instanceof Error && error.message === "ALREADY_DECIDED") {
      return { ok: false, reason: "ALREADY_DECIDED" };
    }
    throw error;
  }

  const decided = await found.db.membershipExitRequest.findUnique({ where: { id: params.requestId }, include: EXIT_INCLUDE });
  if (decided) {
    await runWithCampus(found.key, async () => {
      await notify({
        userId: decided.userId,
        title: `${decided.membershipType === "DCG" ? "DCG" : decided.membershipType === "FAMILY" ? "Forum" : "Unit"} exit ${params.decision.toLowerCase()}`,
        body: params.decision === "APPROVED"
          ? `Your request to leave ${exitGroupLabel(decided)} was approved.${membershipEnded ? "" : " The membership was already inactive."}`
          : `Your request to leave ${exitGroupLabel(decided)} was declined.${decisionReason ? ` ${decisionReason}` : ""}`,
        category: "MEMBERSHIP",
        link: "/dashboard/memberships",
        email: true,
      });
    });
  }

  if (params.decision === "APPROVED" && membershipEnded) {
    if (found.request.membershipType === "UNIT" && found.request.unitId) {
      await runWithCampus(found.key, () => removeUnitExecutiveTag({
        userId: found.request.userId,
        unitId: found.request.unitId!,
        campusId: found.request.campusId,
      }));
      await runWithCampus(found.key, () => revokeAnnouncementExcoForScope({
        actor: params.actor,
        userId: found.request.userId,
        unitId: found.request.unitId!,
        reason: decisionReason ?? "Member left the unit",
      }));
    } else if (found.request.membershipType === "FAMILY" && found.request.familyId) {
      await runWithCampus(found.key, () => removeFamilyExecutiveTag({
        userId: found.request.userId,
        familyId: found.request.familyId!,
        campusId: found.request.campusId,
      }));
      await runWithCampus(found.key, () => revokeAnnouncementExcoForScope({
        actor: params.actor,
        userId: found.request.userId,
        familyId: found.request.familyId!,
        reason: decisionReason ?? "Member left the forum",
      }));
    }
  }

  return { ok: true, requestId: params.requestId };
}

export async function listExitRequestsForAdmin(
  actor: Actor,
  filters: { status?: string; membershipType?: string; campusKey?: string } = {},
): Promise<ExitRequestWithCampusKey[]> {
  if (!actor || actor.status !== "ACTIVE") return [];
  const status = filters.status && ["PENDING", "APPROVED", "DECLINED", "WITHDRAWN"].includes(filters.status)
    ? (filters.status as Prisma.MembershipExitRequestWhereInput["status"])
    : undefined;
  const membershipType = filters.membershipType && ["UNIT", "FAMILY", "DCG"].includes(filters.membershipType)
    ? (filters.membershipType as Prisma.MembershipExitRequestWhereInput["membershipType"])
    : undefined;
  const items = await prisma.membershipExitRequest.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(membershipType ? { membershipType } : {}),
      ...(filters.campusKey ? { campus: { key: filters.campusKey.toUpperCase() } } : {}),
    },
    include: EXIT_INCLUDE,
    orderBy: { createdAt: "asc" },
    take: 200,
  });
  return items
    .filter((request) => canReviewExit(actor, request))
    .map((request) => ({ campusKey: normalizeCampusKey(request.campus?.key) ?? "GK", request }));
}

export async function listExitRequestsForMember(actor: Actor): Promise<ExitRequestWithRelations[]> {
  const { db } = await memberCampus(actor);
  return db.membershipExitRequest.findMany({
    where: { userId: actor.id },
    include: EXIT_INCLUDE,
    orderBy: { createdAt: "desc" },
    take: 50,
  });
}

export async function getPendingExitForMembership(
  actor: Actor,
  membershipType: MembershipExitType,
  membershipId: string,
): Promise<ExitRequestWithRelations | null> {
  const { db } = await memberCampus(actor);
  return db.membershipExitRequest.findFirst({
    where: { userId: actor.id, membershipType, membershipId, status: "PENDING" },
    include: EXIT_INCLUDE,
  });
}
