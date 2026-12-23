import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike } from "@/lib/rbac/permissions";
import {
  assignAdministrativePosition,
  listAssignablePositions,
  revokeAdministrativeAssignment,
} from "@/modules/administration/administrative-assignments.service";
import {
  getActiveAdminAssignment,
  listActiveAdminPositionsForUser,
} from "@/modules/administration/admin-positions";
import { assignCampusPosition } from "@/modules/leadership/leadership.service";
import { assignFamilyHead } from "@/modules/membership/membership.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

async function actorFor(userId: string): Promise<Actor> {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const rows = await prisma.roleAssignment.findMany({
    where: { userId, effectiveUntil: null },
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

function superActor(): Actor {
  return {
    id: "super_admin",
    status: "ACTIVE",
    isSuperAdmin: true,
    assignments: [
      {
        roleId: "env-super-admin",
        roleKey: "SUPER_ADMIN",
        scopeType: "SYSTEM",
        permissions: ["members:read", "members:manage", "leadership:manage", "units:manage", "families:head.assign"] as PermissionKey[],
      },
    ],
  };
}

suite("member-based administrative assignments", () => {
  let campusId = "";
  let unitId = "";
  let familyId = "";
  let memberId = "";
  let secondMemberId = "";
  let familyMemberId = "";
  let secondFamilyMemberId = "";
  let presidentId = "";
  let secretaryId = "";
  let bossoMemberId = "";
  let presidentActor: Actor;
  let secretaryActor: Actor;
  let memberActor: Actor;

  beforeAll(async () => {
    const [gk, bosso, presidentRole, secretaryRole, shalom] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
      prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_PRESIDENT" } }),
      prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_GENERAL_SECRETARY" } }),
      prisma.campusFamily.findFirstOrThrow({
        where: { campus: { key: "GK" }, academicLevel: "100" },
      }),
    ]);
    campusId = gk.id;
    familyId = shalom.id;

    const unit = await prisma.unit.create({
      data: {
        campusId: gk.id,
        key: `QA_${suffix}`,
        name: `QA Unit ${suffix}`,
        headDesignation: "QA Cord",
      },
    });
    unitId = unit.id;

    const [member, secondMember, familyMember, secondFamilyMember, president, secretary, bossoMember] = await Promise.all([
      prisma.user.create({
        data: { name: "QA Assignment Member", email: `qa-assignment-member-${suffix}@example.com`, campusId: gk.id, academicLevel: "200", status: "ACTIVE" },
      }),
      prisma.user.create({
        data: { name: "QA Assignment Second Member", email: `qa-assignment-second-${suffix}@example.com`, campusId: gk.id, academicLevel: "200", status: "ACTIVE" },
      }),
      prisma.user.create({
        data: { name: "QA Assignment Family Member", email: `qa-assignment-family-${suffix}@example.com`, campusId: gk.id, academicLevel: "100", status: "ACTIVE" },
      }),
      prisma.user.create({
        data: { name: "QA Assignment Second Family Member", email: `qa-assignment-second-family-${suffix}@example.com`, campusId: gk.id, academicLevel: "100", status: "ACTIVE" },
      }),
      prisma.user.create({
        data: { name: "QA Assignment President", email: `qa-assignment-president-${suffix}@example.com`, campusId: gk.id, status: "ACTIVE" },
      }),
      prisma.user.create({
        data: { name: "QA Assignment Secretary", email: `qa-assignment-secretary-${suffix}@example.com`, campusId: gk.id, status: "ACTIVE" },
      }),
      prisma.user.create({
        data: { name: "QA Assignment Bosso", email: `qa-assignment-bosso-${suffix}@example.com`, campusId: bosso.id, status: "ACTIVE" },
      }),
    ]);
    memberId = member.id;
    secondMemberId = secondMember.id;
    familyMemberId = familyMember.id;
    secondFamilyMemberId = secondFamilyMember.id;
    presidentId = president.id;
    secretaryId = secretary.id;
    bossoMemberId = bossoMember.id;

    await prisma.roleAssignment.create({
      data: { userId: presidentId, roleId: presidentRole.id, scopeType: "CAMPUS", campusId: gk.id },
    });
    await prisma.roleAssignment.create({
      data: { userId: secretaryId, roleId: secretaryRole.id, scopeType: "CAMPUS", campusId: gk.id },
    });

    [presidentActor, secretaryActor, memberActor] = await Promise.all([
      actorFor(presidentId),
      actorFor(secretaryId),
      actorFor(memberId),
    ]);
  });

  afterAll(async () => {
    const userIds = [memberId, secondMemberId, familyMemberId, secondFamilyMemberId, presidentId, secretaryId, bossoMemberId].filter(Boolean);
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.userTag.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.unitMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.familyMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.familyHeadTerm.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.leadershipAssignment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.roleAssignment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { entityType: "Unit", entityId: unitId },
          { entityType: "CampusFamily", entityId: familyId },
          { entityType: "User", entityId: { in: userIds } },
        ],
      },
    });
    if (unitId) await prisma.unit.deleteMany({ where: { id: unitId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it("assigns a unit-head position to an existing member account", async () => {
    const result = await assignAdministrativePosition(superActor(), {
      userId: memberId,
      positionKey: `UNIT:${unitId}`,
      reason: "QA appointment",
    });
    expect(result.ok).toBe(true);

    const role = await prisma.roleAssignment.findFirstOrThrow({
      where: { userId: memberId, unitId, effectiveUntil: null },
      include: { role: true },
    });
    expect(role.role.key).toBe("UNIT_HEAD");
    expect(role.scopeType).toBe("UNIT");

    const membership = await prisma.unitMembership.findUniqueOrThrow({
      where: { unitId_userId: { unitId, userId: memberId } },
    });
    expect(membership.role).toBe("HEAD");
    expect(membership.status).toBe("ACTIVE");

    const positions = await listActiveAdminPositionsForUser(memberId);
    expect(positions.map((position) => position.label)).toContain("QA Cord GK — QA Unit " + suffix);

    const active = await getActiveAdminAssignment(memberId, role.id);
    expect(active?.option.unitId).toBe(unitId);
    expect(await getActiveAdminAssignment(presidentId, role.id)).toBeNull();

    const activeTags = await prisma.userTag.findMany({
      where: { userId: memberId, unitId, effectiveUntil: null },
      include: { tag: true },
    });
    expect(activeTags.map((row) => row.tag.key)).toContain("UNIT_HEAD");

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: { entityType: "User", entityId: memberId, action: "admin.assignment.grant" },
    });
    expect(audit.actorId).toBeNull();
    expect(audit.actorLabel).toBe("super_admin");
  });

  it("rejects a second active unit head and excludes the occupied unit from assignment choices", async () => {
    const result = await assignAdministrativePosition(superActor(), {
      userId: secondMemberId,
      positionKey: `UNIT:${unitId}`,
      reason: "QA conflicting appointment",
    });
    expect(result).toEqual({ ok: false, reason: "POSITION_OCCUPIED" });

    const assignable = await listAssignablePositions(superActor(), campusId);
    expect(assignable.map((position) => position.key)).not.toContain(`UNIT:${unitId}`);

    await expect(
      prisma.unitMembership.create({
        data: { unitId, userId: secondMemberId, role: "HEAD", status: "ACTIVE" },
      }),
    ).rejects.toMatchObject({ code: "P2002" });
  });

  it("removes the administrative role, membership head role and tag but keeps the member", async () => {
    const role = await prisma.roleAssignment.findFirstOrThrow({
      where: { userId: memberId, unitId, effectiveUntil: null },
    });
    const result = await revokeAdministrativeAssignment(superActor(), {
      assignmentId: role.id,
      reason: "QA removal",
    });
    expect(result.ok).toBe(true);

    const ended = await prisma.roleAssignment.findUniqueOrThrow({ where: { id: role.id } });
    expect(ended.effectiveUntil).not.toBeNull();
    const membership = await prisma.unitMembership.findUniqueOrThrow({
      where: { unitId_userId: { unitId, userId: memberId } },
    });
    expect(membership.role).toBe("MEMBER");
    expect(membership.status).toBe("ACTIVE");

    const activeTags = await prisma.userTag.findMany({
      where: { userId: memberId, unitId, effectiveUntil: null },
      include: { tag: true },
    });
    expect(activeTags).toHaveLength(0);
    expect(await listActiveAdminPositionsForUser(memberId)).toHaveLength(0);
    expect(await getActiveAdminAssignment(memberId, role.id)).toBeNull();
    expect((await prisma.user.findUniqueOrThrow({ where: { id: memberId } })).status).toBe("ACTIVE");

    const assignable = await listAssignablePositions(superActor(), campusId);
    expect(assignable.map((position) => position.key)).toContain(`UNIT:${unitId}`);
  });

  it("rejects a second active campus position holder and allows the position after removal", async () => {
    const position = await prisma.campusLeadershipPosition.findFirstOrThrow({
      where: { campusId, isActive: true, assignments: { none: { effectiveUntil: null } } },
      orderBy: { sortOrder: "asc" },
    });

    const first = await assignCampusPosition({
      actor: superActor(),
      campusId,
      positionKey: position.key,
      userId: memberId,
      notes: "QA campus appointment",
    });
    expect(first.ok).toBe(true);

    const second = await assignCampusPosition({
      actor: superActor(),
      campusId,
      positionKey: position.key,
      userId: secondMemberId,
      notes: "QA conflicting campus appointment",
    });
    expect(second).toEqual({ ok: false, reason: "POSITION_OCCUPIED" });

    await expect(
      prisma.leadershipAssignment.create({
        data: { positionId: position.id, userId: secondMemberId },
      }),
    ).rejects.toMatchObject({ code: "P2002" });

    const assignable = await listAssignablePositions(superActor(), campusId);
    expect(assignable.map((item) => item.key)).not.toContain(`CAMPUS:${position.key}`);

    const removed = await prisma.leadershipAssignment.findFirstOrThrow({
      where: { positionId: position.id, userId: memberId, effectiveUntil: null },
    });
    await prisma.leadershipAssignment.update({
      where: { id: removed.id },
      data: { effectiveUntil: new Date() },
    });
    const available = await listAssignablePositions(superActor(), campusId);
    expect(available.map((item) => item.key)).toContain(`CAMPUS:${position.key}`);
  });

  it("rejects a second active forum head and allows the forum after the term ends", async () => {
    const first = await assignFamilyHead({
      actor: superActor(),
      familyId,
      userId: familyMemberId,
      reason: "QA forum appointment",
    });
    expect(first.ok).toBe(true);

    const second = await assignFamilyHead({
      actor: superActor(),
      familyId,
      userId: secondFamilyMemberId,
      reason: "QA conflicting forum appointment",
    });
    expect(second).toEqual({ ok: false, reason: "POSITION_OCCUPIED" });

    await expect(
      prisma.familyHeadTerm.create({
        data: { familyId, userId: secondFamilyMemberId },
      }),
    ).rejects.toMatchObject({ code: "P2002" });

    const assignable = await listAssignablePositions(superActor(), campusId);
    expect(assignable.map((item) => item.key)).not.toContain(`FAMILY:${familyId}`);

    const term = await prisma.familyHeadTerm.findFirstOrThrow({
      where: { familyId, userId: familyMemberId, endedAt: null },
    });
    await prisma.familyHeadTerm.update({ where: { id: term.id }, data: { endedAt: new Date() } });
    const available = await listAssignablePositions(superActor(), campusId);
    expect(available.map((item) => item.key)).toContain(`FAMILY:${familyId}`);
  });

  it("rejects self-assignment, general-secretary assignment and cross-campus assignment", async () => {
    const self = await assignAdministrativePosition(presidentActor, {
      userId: presidentId,
      positionKey: `UNIT:${unitId}`,
    });
    expect(self).toEqual({ ok: false, reason: "SELF_ASSIGN_FORBIDDEN" });

    const secretary = await assignAdministrativePosition(secretaryActor, {
      userId: memberId,
      positionKey: `UNIT:${unitId}`,
    });
    expect(secretary).toEqual({ ok: false, reason: "FORBIDDEN" });

    const crossCampus = await assignAdministrativePosition(presidentActor, {
      userId: bossoMemberId,
      positionKey: `UNIT:${unitId}`,
    });
    expect(crossCampus).toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("never grants the environment Super Administrator role to a member", async () => {
    const { grantRole } = await import("@/modules/system/system.service");
    const result = await grantRole(superActor(), {
      userId: memberId,
      roleKey: "SUPER_ADMIN" as never,
      scopeType: "SYSTEM",
    });
    expect(result).toEqual({ ok: false, reason: "SUPER_ADMIN_IS_ENVIRONMENT_ONLY" });
  });

  it("stops resolving an assignment when the member account is suspended", async () => {
    const assignment = await prisma.roleAssignment.findFirstOrThrow({
      where: { userId: presidentId, effectiveUntil: null },
    });
    await prisma.user.update({ where: { id: presidentId }, data: { status: "SUSPENDED" } });
    try {
      expect(await getActiveAdminAssignment(presidentId, assignment.id)).toBeNull();
    } finally {
      await prisma.user.update({ where: { id: presidentId }, data: { status: "ACTIVE" } });
    }
  });

  it("keeps the exclusive-position preflight view empty", async () => {
    const rows = await prisma.$queryRaw<Array<{ count: number }>>`
      SELECT COUNT(*)::int AS "count" FROM "ExclusivePositionConflict"
    `;
    expect(rows[0]?.count).toBe(0);
  });

  it("does not grant a unit-head role to a member without an active assignment", () => {
    expect(memberActor.assignments).toHaveLength(0);
  });
  it("returns the existing active assignment when the same role is granted twice", async () => {
    const { grantRole } = await import("@/modules/system/system.service");
    const input = {
      userId: secondMemberId,
      roleKey: "UNIT_HEAD" as const,
      scopeType: "UNIT" as const,
      campusId,
      unitId,
    };
    const first = await grantRole(superActor(), input);
    expect(first.ok).toBe(true);
    const countAfterFirst = await prisma.roleAssignment.count({
      where: { userId: secondMemberId, unitId, role: { key: "UNIT_HEAD" }, effectiveUntil: null },
    });
    const second = await grantRole(superActor(), input);
    expect(second.ok).toBe(true);
    const countAfterSecond = await prisma.roleAssignment.count({
      where: { userId: secondMemberId, unitId, role: { key: "UNIT_HEAD" }, effectiveUntil: null },
    });
    expect(countAfterSecond).toBe(countAfterFirst);
  });

});
