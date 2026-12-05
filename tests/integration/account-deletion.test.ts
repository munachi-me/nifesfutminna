import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike } from "@/lib/rbac/permissions";
import {
  requestAccountDeletion,
  reviewAccountDeletionRequest,
  withdrawAccountDeletionRequest,
} from "@/modules/members/account-deletion.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("account deletion workflow", () => {
  let campusId = "";
  let memberId = "";
  let reviewerId = "";
  let unitHeadId = "";
  let memberActor: Actor;
  let reviewerActor: Actor;
  let unitHeadActor: Actor;

  async function actorFor(userId: string): Promise<Actor> {
    const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
    const rows = await prisma.roleAssignment.findMany({
      where: { userId },
      include: { role: { include: { rolePerms: { include: { permission: true } } } } },
    });
    const assignments: RoleAssignmentLike[] = rows.map((row) => ({
      roleId: row.roleId,
      roleKey: row.role.key as RoleAssignmentLike["roleKey"],
      scopeType: row.scopeType,
      campusId: row.campusId,
      unitId: row.unitId,
      familyId: row.familyId,
      dcgGroupId: row.dcgGroupId,
      genderScope: row.genderScope,
      effectiveFrom: row.effectiveFrom,
      effectiveUntil: row.effectiveUntil,
      permissions: row.role.rolePerms.map((entry) => entry.permission.key as PermissionKey),
    }));
    return { id: user.id, status: user.status, campusId: user.campusId, assignments };
  }

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const unit = await prisma.unit.findFirstOrThrow({ where: { campusId, key: "PRAYER" } });
    const memberRole = await prisma.role.findUniqueOrThrow({ where: { key: "MEMBER" } });
    const reviewerRole = await prisma.role.findUniqueOrThrow({ where: { key: "SUPER_ADMIN" } });
    const unitHeadRole = await prisma.role.findUniqueOrThrow({ where: { key: "UNIT_HEAD" } });

    const member = await prisma.user.create({
      data: { name: "QA Deletion Member", email: `qa-deletion-member-${suffix}@example.com`, campusId, status: "ACTIVE" },
    });
    const reviewer = await prisma.user.create({
      data: { name: "QA Deletion Reviewer", email: `qa-deletion-reviewer-${suffix}@example.com`, campusId, status: "ACTIVE" },
    });
    const unitHead = await prisma.user.create({
      data: { name: "QA Deletion Unit Head", email: `qa-deletion-unit-head-${suffix}@example.com`, campusId, status: "ACTIVE" },
    });
    memberId = member.id;
    reviewerId = reviewer.id;
    unitHeadId = unitHead.id;

    await prisma.roleAssignment.create({ data: { userId: memberId, roleId: memberRole.id, scopeType: "CAMPUS", campusId } });
    await prisma.roleAssignment.create({ data: { userId: reviewerId, roleId: reviewerRole.id, scopeType: "SYSTEM" } });
    await prisma.roleAssignment.create({
      data: { userId: unitHeadId, roleId: unitHeadRole.id, scopeType: "UNIT", unitId: unit.id },
    });

    memberActor = await actorFor(memberId);
    reviewerActor = await actorFor(reviewerId);
    unitHeadActor = await actorFor(unitHeadId);
  });

  afterAll(async () => {
    const userIds = [memberId, reviewerId, unitHeadId].filter(Boolean);
    const requestIds = (
      await prisma.accountDeletionRequest.findMany({ where: { userId: { in: userIds } }, select: { id: true } })
    ).map((row) => row.id);
    await prisma.accountDeletionRequest.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({
      where: { OR: [{ actorId: { in: userIds } }, { entityType: "AccountDeletionRequest", entityId: { in: requestIds } }] },
    });
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it("lets a member request and withdraw deletion", async () => {
    const requested = await requestAccountDeletion(memberActor, "Moving on");
    expect(requested.ok).toBe(true);
    const pending = await prisma.accountDeletionRequest.findFirstOrThrow({
      where: { userId: memberId, status: "PENDING" },
    });
    expect(pending.reason).toBe("Moving on");

    const duplicate = await requestAccountDeletion(memberActor);
    expect(duplicate).toEqual({ ok: false, reason: "ALREADY_PENDING" });

    const withdrawn = await withdrawAccountDeletionRequest(memberActor);
    expect(withdrawn.ok).toBe(true);
    const afterWithdraw = await prisma.accountDeletionRequest.findUniqueOrThrow({ where: { id: pending.id } });
    expect(afterWithdraw.status).toBe("WITHDRAWN");
  });

  it("rejects review by a unit head without deletion-review permission", async () => {
    const requested = await requestAccountDeletion(memberActor);
    expect(requested.ok).toBe(true);
    if (!requested.ok) return;

    const result = await reviewAccountDeletionRequest({
      actor: unitHeadActor,
      requestId: requested.requestId,
      decision: "APPROVED",
    });
    expect(result).toEqual({ ok: false, reason: "FORBIDDEN" });
    const stillPending = await prisma.accountDeletionRequest.findUniqueOrThrow({ where: { id: requested.requestId } });
    expect(stillPending.status).toBe("PENDING");
  });

  it("allows a reviewer to reject and keeps the account active", async () => {
    const pending = await prisma.accountDeletionRequest.findFirstOrThrow({
      where: { userId: memberId, status: "PENDING" },
    });
    const result = await reviewAccountDeletionRequest({
      actor: reviewerActor,
      requestId: pending.id,
      decision: "REJECTED",
      note: "Please contact the campus secretary.",
    });
    expect(result.ok).toBe(true);
    const rejected = await prisma.accountDeletionRequest.findUniqueOrThrow({ where: { id: pending.id } });
    expect(rejected.status).toBe("REJECTED");
    const member = await prisma.user.findUniqueOrThrow({ where: { id: memberId } });
    expect(member.status).toBe("ACTIVE");
    expect(member.email).toBe(`qa-deletion-member-${suffix}@example.com`);
  });

  it("prevents self-review", async () => {
    const ownRequest = await requestAccountDeletion(reviewerActor);
    expect(ownRequest.ok).toBe(true);
    if (!ownRequest.ok) return;
    const result = await reviewAccountDeletionRequest({
      actor: reviewerActor,
      requestId: ownRequest.requestId,
      decision: "APPROVED",
    });
    expect(result).toEqual({ ok: false, reason: "SELF_REVIEW_FORBIDDEN" });
  });

  it("anonymises the account on approval while preserving the audit trail", async () => {
    const requested = await requestAccountDeletion(memberActor, "Final request");
    expect(requested.ok).toBe(true);
    if (!requested.ok) return;

    const result = await reviewAccountDeletionRequest({
      actor: reviewerActor,
      requestId: requested.requestId,
      decision: "APPROVED",
      note: "Approved",
    });
    expect(result.ok).toBe(true);

    const member = await prisma.user.findUniqueOrThrow({ where: { id: memberId } });
    expect(member.status).toBe("DEACTIVATED");
    expect(member.name).toBe("Deleted member");
    expect(member.email).toMatch(/^deleted-.*@deleted\.nifes\.local$/);
    expect(member.phone).toBeNull();

    const request = await prisma.accountDeletionRequest.findUniqueOrThrow({ where: { id: requested.requestId } });
    expect(request.status).toBe("APPROVED");

    const liveAssignments = await prisma.roleAssignment.count({
      where: { userId: memberId, effectiveUntil: null },
    });
    expect(liveAssignments).toBe(0);

    const audit = await prisma.auditLog.findFirst({
      where: { action: "account.deletion.approve", entityId: memberId },
    });
    expect(audit).not.toBeNull();
  });
});
