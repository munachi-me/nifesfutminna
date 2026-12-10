import { allCampusPrismas, getCampusPrisma, prisma } from "@/lib/db/client";
import { runWithCampus } from "@/lib/db/campus-context";
import { normalizeCampusKey, type CampusKey } from "@/lib/db/campus-constants";
import { can, campusIdsFor, type Actor } from "@/lib/rbac/authorize";
import { actorAuditFields, actorAuditLabel, actorUserId } from "@/lib/rbac/actor";
import { recordAudit } from "@/modules/audit/audit.service";
import { notify } from "@/modules/notifications/services/notification.service";
import {
  completeCleanupRequest,
  processAssetDeletionJobs,
  queueAccountCleanup,
  type CleanupResult,
} from "@/modules/files/asset-cleanup.service";

export const ACCOUNT_DELETION_REVIEW_PERMISSION = "accounts:deletion.review" as const;

export async function getLatestAccountDeletionRequest(userId: string) {
  return prisma.accountDeletionRequest.findFirst({
    where: { userId },
    orderBy: { requestedAt: "desc" },
    include: { decidedBy: { select: { name: true } } },
  });
}

export async function requestAccountDeletion(actor: Actor, reason?: string) {
  if (actor.status !== "ACTIVE" && actor.status !== "GRADUATED") {
    return { ok: false as const, reason: "INACTIVE_ACCOUNT" };
  }

  const existing = await prisma.accountDeletionRequest.findFirst({
    where: { userId: actor.id, status: "PENDING" },
  });
  if (existing) return { ok: false as const, reason: "ALREADY_PENDING" };

  const user = await prisma.user.findUnique({
    where: { id: actor.id },
    select: { id: true, name: true, email: true, campusId: true },
  });
  if (!user) return { ok: false as const, reason: "NOT_FOUND" };

  const request = await prisma.accountDeletionRequest.create({
    data: {
      userId: actor.id,
      reason: reason?.trim() || null,
    },
  });

  await recordAudit({
    ...actorAuditFields(actor),
    action: "account.deletion.request",
    entityType: "AccountDeletionRequest",
    entityId: request.id,
    after: { status: "PENDING" },
  });

  const reviewerAssignments = await prisma.roleAssignment.findMany({
    where: {
      effectiveUntil: null,
      OR: [
        { role: { key: "SUPER_ADMIN" } },
        { role: { rolePerms: { some: { permission: { key: ACCOUNT_DELETION_REVIEW_PERMISSION } } } } },
      ],
    },
    include: {
      user: { select: { id: true, status: true, campusId: true } },
    },
  });
  const reviewerIds = [
    ...new Set(
      reviewerAssignments
        .filter(
          (assignment) =>
            assignment.user.status === "ACTIVE" &&
            (assignment.scopeType === "SYSTEM" || assignment.campusId === user.campusId),
        )
        .map((assignment) => assignment.user.id),
    ),
  ];

  await Promise.all(
    reviewerIds.map((userId) =>
      notify({
        userId,
        title: "Account deletion request",
        body: `${user.name} has requested deletion of their account. Review the request in account administration.`,
        category: "SYSTEM",
        context: "ADMIN",
        scope: { type: "CAMPUS", campusId: user.campusId },
        link: "/admin/account-deletion-requests",
        email: true,
      }),
    ),
  );

  return { ok: true as const, requestId: request.id };
}

export async function withdrawAccountDeletionRequest(actor: Actor) {
  const request = await prisma.accountDeletionRequest.findFirst({
    where: { userId: actor.id, status: "PENDING" },
    orderBy: { requestedAt: "desc" },
  });
  if (!request) return { ok: false as const, reason: "NOT_FOUND" };

  await prisma.accountDeletionRequest.update({
    where: { id: request.id },
    data: {
      status: "WITHDRAWN",
      decidedById: actor.id,
      decidedAt: new Date(),
      decisionNote: "Withdrawn by member",
    },
  });
  await recordAudit({
    ...actorAuditFields(actor),
    action: "account.deletion.withdraw",
    entityType: "AccountDeletionRequest",
    entityId: request.id,
    before: { status: request.status },
    after: { status: "WITHDRAWN" },
  });
  return { ok: true as const };
}

export async function listAccountDeletionRequests(actor: Actor, campusKey?: CampusKey | null) {
  const system = can(actor, "system:manage", {});
  const campusIds = campusIdsFor(actor, [ACCOUNT_DELETION_REVIEW_PERMISSION]);
  if (!system && campusIds.length === 0) return [];

  const include = {
    user: {
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        academicLevel: true,
        department: true,
        campus: { select: { key: true, name: true } },
      },
    },
    decidedBy: { select: { name: true } },
  } as const;

  if (actor.isSuperAdmin) {
    const owners = campusKey ? [{ key: campusKey, db: getCampusPrisma(campusKey) }] : allCampusPrismas();
    const rows = await Promise.all(owners.map(async ({ key, db }) => {
      const items = await db.accountDeletionRequest.findMany({
        where: {},
        include,
        orderBy: [{ status: "asc" }, { requestedAt: "asc" }],
        take: 200,
      });
      return items.map((item) => ({ ...item, campusKey: key }));
    }));
    return rows.flat().sort((a, b) => a.status.localeCompare(b.status) || a.requestedAt.getTime() - b.requestedAt.getTime()).slice(0, 200);
  }

  return prisma.accountDeletionRequest.findMany({
    where: system ? {} : { user: { campusId: { in: campusIds } } },
    include,
    orderBy: [{ status: "asc" }, { requestedAt: "asc" }],
    take: 200,
  });
}

export async function reviewAccountDeletionRequest(params: {
  actor: Actor;
  requestId: string;
  decision: "APPROVED" | "REJECTED";
  note?: string;
  campusKey?: CampusKey | null;
}): Promise<{ ok: true; cleanup?: CleanupResult } | { ok: false; reason: string }> {
  const key = params.campusKey ? normalizeCampusKey(params.campusKey) : null;
  if (key) {
    return runWithCampus(key, () => reviewAccountDeletionRequest({ ...params, campusKey: null }));
  }

  const request = await prisma.accountDeletionRequest.findUnique({
    where: { id: params.requestId },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          status: true,
          campusId: true,
        },
      },
    },
  });
  if (!request) return { ok: false as const, reason: "NOT_FOUND" };
  if (request.status !== "PENDING") return { ok: false as const, reason: "INVALID_TRANSITION" };
  if (request.userId === params.actor.id) return { ok: false as const, reason: "SELF_REVIEW_FORBIDDEN" };

  const allowed =
    can(params.actor, ACCOUNT_DELETION_REVIEW_PERMISSION, { campusId: request.user.campusId }) ||
    can(params.actor, "system:manage", {});
  if (!allowed) return { ok: false as const, reason: "FORBIDDEN" };

  const reviewerId = actorUserId(params.actor);
  const now = new Date();
  const note = params.note?.trim() || null;

  if (params.decision === "REJECTED") {
    await prisma.accountDeletionRequest.update({
      where: { id: request.id },
      data: {
        status: "REJECTED",
        decidedById: reviewerId,
        decidedAt: now,
        decisionNote: note,
      },
    });
    await recordAudit({
      actorId: reviewerId,
      actorType: params.actor.isSuperAdmin ? "SYSTEM" : "USER",
      actorLabel: actorAuditLabel(params.actor),
      action: "account.deletion.reject",
      entityType: "AccountDeletionRequest",
      entityId: request.id,
      before: { status: request.status },
      after: { status: "REJECTED" },
      reason: note ?? undefined,
    });
    await notify({
      userId: request.userId,
      title: "Account deletion request not approved",
      body: note
        ? `Your account remains active. Reviewer note: ${note}`
        : "Your account remains active. Contact the fellowship administrators if you need more information.",
      category: "SYSTEM",
      link: "/settings",
      email: true,
    });
    return { ok: true as const };
  }

  const jobIds = await prisma.$transaction(async (tx) => {
    const queuedJobIds = await queueAccountCleanup(tx, {
      userId: request.userId,
      requestId: request.id,
      reason: "account-deletion",
      requestedById: reviewerId,
    });
    await tx.user.update({
      where: { id: request.userId },
      data: {
        name: "Former member",
        email: `deleted-${request.userId}@deleted.nifes.local`,
        emailVerified: false,
        image: null,
        phone: null,
        gender: null,
        department: null,
        academicLevel: null,
        location: null,
        matricNumber: null,
        photoFileId: null,
        status: "DEACTIVATED",
        anonymizedAt: now,
      },
    });
    await tx.session.deleteMany({ where: { userId: request.userId } });
    await tx.account.deleteMany({ where: { userId: request.userId } });
    await tx.roleAssignment.updateMany({
      where: { userId: request.userId, effectiveUntil: null },
      data: { effectiveUntil: now },
    });
    await tx.userTag.updateMany({
      where: { userId: request.userId, effectiveUntil: null },
      data: { effectiveUntil: now },
    });
    await tx.leadershipAssignment.updateMany({
      where: { userId: request.userId, effectiveUntil: null },
      data: { effectiveUntil: now },
    });
    await tx.familyHeadTerm.updateMany({
      where: { userId: request.userId, endedAt: null },
      data: { endedAt: now },
    });
    await tx.unitMembership.updateMany({
      where: { userId: request.userId, status: "ACTIVE" },
      data: { status: "REMOVED", role: "MEMBER", suspendedAt: now, suspendedById: reviewerId },
    });
    await tx.familyMembership.updateMany({
      where: { userId: request.userId, status: "ACTIVE" },
      data: { status: "REMOVED", role: "MEMBER", suspendedAt: now, suspendedById: reviewerId },
    });
    await tx.notification.deleteMany({ where: { userId: request.userId } });
    await tx.emailDeliveryRecord.updateMany({
      where: { OR: [{ relatedUserId: request.userId }, { toEmail: request.user.email }] },
      data: {
        toEmail: `deleted-${request.userId}@deleted.nifes.local`,
        subject: null,
        textBody: null,
        htmlBody: null,
        relatedUserId: null,
        dedupeKey: null,
        error: null,
      },
    });
    await tx.fileAccessAudit.updateMany({ where: { actorId: request.userId }, data: { actorId: null } });
    await tx.accountDeletionRequest.update({
      where: { id: request.id },
      data: {
        status: "APPROVED",
        decidedById: reviewerId,
        decidedAt: now,
        decisionNote: note,
      },
    });
    await tx.auditLog.create({
      data: {
        actorId: reviewerId,
        actorType: params.actor.isSuperAdmin ? "SYSTEM" : "USER",
        actorLabel: actorAuditLabel(params.actor),
        action: "account.deletion.approve",
        entityType: "User",
        entityId: request.userId,
        before: { status: request.user.status, hadEmail: Boolean(request.user.email), hadName: Boolean(request.user.name) },
        after: { status: "DEACTIVATED", anonymized: true, requestId: request.id },
        reason: note ?? undefined,
      },
    });
    return queuedJobIds;
  }, { timeout: 20_000, maxWait: 10_000 });

  const cleanup: CleanupResult = await processAssetDeletionJobs(params.actor, jobIds);
  await completeCleanupRequest(request.id);
  await recordAudit({
    ...actorAuditFields(params.actor),
    action: "account.deletion.cleanup",
    entityType: "AccountDeletionRequest",
    entityId: request.id,
    after: { ...cleanup, jobIds },
  });
  return { ok: true as const, cleanup };
}
