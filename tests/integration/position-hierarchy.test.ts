import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import { can, type Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike } from "@/lib/rbac/permissions";
import { assignCampusPosition, removeCampusPosition } from "@/modules/leadership/leadership.service";
import { assignFamilyHead, assignUnitHead, removeUnitHead } from "@/modules/membership/membership.service";
import { assignFamilyExecutive, assignUnitExecutive } from "@/modules/leadership/leadership-executives.service";
import { assignAssistantCord, listActiveAssistantCordAssignments, removeAssistantCord } from "@/modules/positions/position-assignments.service";
import { EXECUTIVE_CATEGORY } from "@/modules/positions/position.types";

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
  return { id: user.id, status: user.status, gender: user.gender, campusId: user.campusId, assignments };
}

suite("executive position hierarchy and assignment policy", () => {
  let gkId = "";
  let bossoId = "";
  let unitOneId = "";
  let unitTwoId = "";
  let family200Id = "";
  let family300Id = "";
  let familyIdentityIds: string[] = [];
  let presidentId = "";
  let mainMemberId = "";
  let unitMemberId = "";
  let forumMemberId = "";
  let assistantMaleId = "";
  let assistantFemaleId = "";
  let unitExecMemberId = "";
  let bossoMemberId = "";
  let president: Actor;

  beforeAll(async () => {
    const [gk, bosso, presidentRole] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
      prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_PRESIDENT" } }),
    ]);
    gkId = gk.id;
    bossoId = bosso.id;

    const [identityA, identityB] = await Promise.all([
      prisma.familyIdentity.create({ data: { name: `Hierarchy Family A ${suffix}` } }),
      prisma.familyIdentity.create({ data: { name: `Hierarchy Family B ${suffix}` } }),
    ]);
    familyIdentityIds = [identityA.id, identityB.id];
    const [familyA, familyB] = await Promise.all([
      prisma.campusFamily.create({ data: { familyIdentityId: identityA.id, campusId: gkId, academicLevel: "200" } }),
      prisma.campusFamily.create({ data: { familyIdentityId: identityB.id, campusId: gkId, academicLevel: "200" } }),
    ]);
    family200Id = familyA.id;
    family300Id = familyB.id;

    const [unitOne, unitTwo] = await Promise.all([
      prisma.unit.create({
        data: { campusId: gkId, key: `HIER_ONE_${suffix}`, name: `Hierarchy One ${suffix}`, headDesignation: "Hierarchy One Cord" },
      }),
      prisma.unit.create({
        data: { campusId: gkId, key: `HIER_TWO_${suffix}`, name: `Hierarchy Two ${suffix}`, headDesignation: "Hierarchy Two Cord" },
      }),
    ]);
    unitOneId = unitOne.id;
    unitTwoId = unitTwo.id;

    const [presidentUser, main, unit, forum, assistantMale, assistantFemale, unitExec, bossoUser] = await Promise.all([
      prisma.user.create({ data: { name: "Hierarchy President", email: `hier-president-${suffix}@example.com`, campusId: gkId, status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "Hierarchy Main", email: `hier-main-${suffix}@example.com`, campusId: gkId, gender: "MALE", academicLevel: "300", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "Hierarchy Unit", email: `hier-unit-${suffix}@example.com`, campusId: gkId, academicLevel: "300", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "Hierarchy Forum", email: `hier-forum-${suffix}@example.com`, campusId: gkId, academicLevel: "200", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "Hierarchy Assistant Male", email: `hier-assist-m-${suffix}@example.com`, campusId: gkId, gender: "MALE", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "Hierarchy Assistant Female", email: `hier-assist-f-${suffix}@example.com`, campusId: gkId, gender: "FEMALE", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "Hierarchy Unit Exec", email: `hier-unit-exec-${suffix}@example.com`, campusId: gkId, status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "Hierarchy Bosso", email: `hier-bosso-${suffix}@example.com`, campusId: bossoId, status: "ACTIVE" } }),
    ]);
    presidentId = presidentUser.id;
    mainMemberId = main.id;
    unitMemberId = unit.id;
    forumMemberId = forum.id;
    assistantMaleId = assistantMale.id;
    assistantFemaleId = assistantFemale.id;
    unitExecMemberId = unitExec.id;
    bossoMemberId = bossoUser.id;

    await prisma.roleAssignment.create({
      data: { userId: presidentId, roleId: presidentRole.id, scopeType: "CAMPUS", campusId: gkId },
    });
    await prisma.unitMembership.create({
      data: { unitId: unitTwoId, userId: unitMemberId, role: "MEMBER", status: "ACTIVE" },
    });
    await prisma.familyMembership.create({
      data: { familyId: family300Id, userId: forumMemberId, role: "MEMBER", status: "ACTIVE" },
    });
    await prisma.unitMembership.create({
      data: { unitId: unitTwoId, userId: unitExecMemberId, role: "MEMBER", status: "ACTIVE" },
    });
    president = await actorFor(presidentId);
  });

  afterAll(async () => {
    const userIds = [presidentId, mainMemberId, unitMemberId, forumMemberId, assistantMaleId, assistantFemaleId, unitExecMemberId, bossoMemberId].filter(Boolean);
    await prisma.executiveAssignment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.userTag.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.unitMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.familyMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.familyHeadTerm.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.leadershipAssignment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.roleAssignment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { actorId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { entityId: { in: userIds } } });
    await prisma.unit.deleteMany({ where: { id: { in: [unitOneId, unitTwoId].filter(Boolean) } } });
    await prisma.campusFamily.deleteMany({ where: { id: { in: [family200Id, family300Id].filter(Boolean) } } });
    await prisma.familyIdentity.deleteMany({ where: { id: { in: familyIdentityIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it("allows exactly one Main House position and rejects any Unit position", async () => {
    const first = await assignCampusPosition({
      actor: president,
      campusId: gkId,
      positionKey: "TREASURER",
      userId: mainMemberId,
      notes: "Hierarchy test",
    });
    expect(first.ok).toBe(true);

    const second = await assignCampusPosition({
      actor: president,
      campusId: gkId,
      positionKey: "FINANCIAL_SECRETARY",
      userId: mainMemberId,
      notes: "Hierarchy test",
    });
    expect(second).toEqual({ ok: false, reason: "MAIN_HOUSE_LIMIT" });

    const unitAttempt = await assignUnitHead({
      actor: president,
      unitId: unitOneId,
      userId: mainMemberId,
      reason: "Hierarchy test",
    });
    expect(unitAttempt).toEqual({ ok: false, reason: "MAIN_HOUSE_UNIT_CONFLICT" });

    const ledger = await prisma.executiveAssignment.findMany({
      where: { userId: mainMemberId, status: "ACTIVE" },
    });
    expect(ledger).toHaveLength(1);
    expect(ledger[0]).toMatchObject({ category: "MAIN_HOUSE", countsAsMainHouse: true, campusId: gkId });

    const assistantOnMain = await assignAssistantCord({
      actor: president,
      campusId: gkId,
      userId: mainMemberId,
      category: EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD,
      reason: "Hierarchy test",
    });
    expect(assistantOnMain.ok).toBe(true);
    await removeAssistantCord({
      actor: president,
      campusId: gkId,
      userId: mainMemberId,
      category: EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD,
      reason: "Hierarchy test cleanup",
    });
  });

  it("allows one Unit position and rejects a Main House position or a second Unit position", async () => {
    const head = await assignUnitHead({
      actor: president,
      unitId: unitOneId,
      userId: unitMemberId,
      reason: "Hierarchy test",
    });
    expect(head.ok).toBe(true);

    const secondUnit = await assignUnitExecutive({
      actor: president,
      unitId: unitTwoId,
      userId: unitMemberId,
      positionTitle: "Assistant Hierarchy Cord",
      reason: "Hierarchy test",
    });
    expect(secondUnit).toEqual({ ok: false, reason: "UNIT_LIMIT" });

    const mainAttempt = await assignCampusPosition({
      actor: president,
      campusId: gkId,
      positionKey: "GENERAL_SECRETARY",
      userId: unitMemberId,
      notes: "Hierarchy test",
    });
    expect(mainAttempt).toEqual({ ok: false, reason: "MAIN_HOUSE_UNIT_CONFLICT" });

    const membership = await prisma.unitMembership.findUniqueOrThrow({
      where: { unitId_userId: { unitId: unitOneId, userId: unitMemberId } },
    });
    expect(membership.role).toBe("HEAD");
    expect(membership.positionCategory).toBe("UNIT_HEAD");

    const unitExec = await assignUnitExecutive({
      actor: president,
      unitId: unitTwoId,
      userId: unitExecMemberId,
      positionTitle: "Hierarchy Unit Assistant",
      reason: "Hierarchy test",
    });
    expect(unitExec.ok).toBe(true);
    const unitExecLedger = await prisma.executiveAssignment.findFirst({
      where: { userId: unitExecMemberId, status: "ACTIVE" },
    });
    expect(unitExecLedger).toMatchObject({ category: "UNIT_EXCO", isUnitExco: true });
  });

  it("allows a Forum Head with a Unit position but only one Forum Head", async () => {
    const forumHead = await assignFamilyHead({
      actor: president,
      familyId: family200Id,
      userId: forumMemberId,
      reason: "Hierarchy test",
    });
    expect(forumHead.ok).toBe(true);

    const secondForumHead = await assignFamilyHead({
      actor: president,
      familyId: family300Id,
      userId: forumMemberId,
      reason: "Hierarchy test",
    });
    expect(secondForumHead).toEqual({ ok: false, reason: "FORUM_HEAD_LIMIT" });

    const unitAttempt = await assignUnitHead({
      actor: president,
      unitId: unitTwoId,
      userId: forumMemberId,
      reason: "Hierarchy test",
    });
    expect(unitAttempt.ok).toBe(true);

    const familyExec = await assignFamilyExecutive({
      actor: president,
      familyId: family300Id,
      userId: forumMemberId,
      positionTitle: "Hierarchy Family Assistant",
      reason: "Hierarchy test",
    });
    expect(familyExec.ok).toBe(true);

    const positions = await prisma.executiveAssignment.findMany({
      where: { userId: forumMemberId, status: "ACTIVE" },
      orderBy: { startedAt: "asc" },
    });
    expect(positions.map((position) => position.category)).toEqual([
      "FORUM_HEAD",
      "UNIT_HEAD",
      "FORUM_EXCO",
    ]);
    const familyMembership = await prisma.familyMembership.findUniqueOrThrow({
      where: { familyId_userId: { familyId: family200Id, userId: forumMemberId } },
    });
    expect(familyMembership.positionCategory).toBe("FORUM_HEAD");
  });

  it("supports Assistant Cord designations with gender rules and no full Cord permissions", async () => {
    const wrongGender = await assignAssistantCord({
      actor: president,
      campusId: gkId,
      userId: assistantMaleId,
      category: EXECUTIVE_CATEGORY.ASSISTANT_SISTERS_CORD,
      reason: "Hierarchy test",
    });
    expect(wrongGender).toEqual({ ok: false, reason: "GENDER_MISMATCH" });

    const male = await assignAssistantCord({
      actor: president,
      campusId: gkId,
      userId: assistantMaleId,
      category: EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD,
      reason: "Hierarchy test",
    });
    expect(male.ok).toBe(true);

    const female = await assignAssistantCord({
      actor: president,
      campusId: gkId,
      userId: assistantFemaleId,
      category: EXECUTIVE_CATEGORY.ASSISTANT_SISTERS_CORD,
      reason: "Hierarchy test",
    });
    expect(female.ok).toBe(true);

    const maleAssignments = await listActiveAssistantCordAssignments(assistantMaleId);
    expect(maleAssignments).toHaveLength(1);
    expect(maleAssignments[0]).toMatchObject({
      category: "ASSISTANT_BROTHERS_CORD",
      countsAsMainHouse: false,
      isAssistantCord: true,
    });
    const assistantActor = await actorFor(assistantMaleId);
    expect(can(assistantActor, "leadership:manage", { campusId: gkId })).toBe(false);

    const tag = await prisma.userTag.findFirst({
      where: { userId: assistantMaleId, tag: { key: "ASSISTANT_BROTHERS_CORD" }, effectiveUntil: null },
      include: { tag: true },
    });
    expect(tag?.tag.key).toBe("ASSISTANT_BROTHERS_CORD");

    const removed = await removeAssistantCord({
      actor: president,
      campusId: gkId,
      userId: assistantMaleId,
      category: EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD,
      reason: "Hierarchy test",
    });
    expect(removed.ok).toBe(true);
    expect(await listActiveAssistantCordAssignments(assistantMaleId)).toHaveLength(0);
  });

  it("serializes concurrent assignments to the same Assistant Cord position", async () => {
    const [first, second] = await Promise.all([
      assignAssistantCord({
        actor: president,
        campusId: gkId,
        userId: assistantMaleId,
        category: EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD,
        reason: "Hierarchy concurrency test",
      }),
      assignAssistantCord({
        actor: president,
        campusId: gkId,
        userId: mainMemberId,
        category: EXECUTIVE_CATEGORY.ASSISTANT_BROTHERS_CORD,
        reason: "Hierarchy concurrency test",
      }),
    ]);
    const outcomes = [first, second];
    expect(outcomes.filter((outcome) => outcome.ok)).toHaveLength(1);
    expect(outcomes.find((outcome) => !outcome.ok)).toEqual({ ok: false, reason: "POSITION_OCCUPIED" });
  });

  it("enforces campus scope and records ended history", async () => {
    const crossCampus = await assignUnitHead({
      actor: president,
      unitId: unitOneId,
      userId: bossoMemberId,
      reason: "Hierarchy test",
    });
    expect(crossCampus).toEqual({ ok: false, reason: "CAMPUS_MISMATCH" });

    const removed = await removeUnitHead({
      actor: president,
      unitId: unitOneId,
      reason: "Hierarchy test end",
    });
    expect(removed.ok).toBe(true);

    const ended = await prisma.executiveAssignment.findMany({
      where: { userId: unitMemberId, sourceType: "UNIT_MEMBERSHIP" },
    });
    expect(ended.length).toBeGreaterThan(0);
    expect(ended.every((assignment) => assignment.status === "ENDED" && assignment.endedAt)).toBe(true);

    const campusRemoved = await removeCampusPosition({
      actor: president,
      campusId: gkId,
      positionKey: "TREASURER",
      reason: "Hierarchy test end",
    });
    expect(campusRemoved.ok).toBe(true);
  });
});
