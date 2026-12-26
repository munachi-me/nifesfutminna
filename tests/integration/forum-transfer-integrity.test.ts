import { afterEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import { demoteForums, previewForumDemotion, previewForumPromotion, promoteForums } from "@/modules/membership/forum.service";
import { cleanupForumScenario, createForumScenario, type ForumScenario } from "./forum-fixtures";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const scenarios: ForumScenario[] = [];

const superActor: Actor = {
  id: "forum-transfer-integrity-super",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [{
    roleId: "qa-forum-integrity-super",
    roleKey: "SUPER_ADMIN",
    scopeType: "SYSTEM",
    permissions: ["members:manage", "families:reassign"] as PermissionKey[],
  }],
};

async function scenario(options: Parameters<typeof createForumScenario>[0] = {}) {
  const created = await createForumScenario(options);
  scenarios.push(created);
  return created;
}

async function auditCount(scenario: ForumScenario, action: "forum.promote" | "forum.demote") {
  return prisma.auditLog.count({
    where: { entityType: "Campus", entityId: scenario.campusId, action, reason: { contains: scenario.token } },
  });
}

suite("forum transfer integrity", () => {
  afterEach(async () => {
    while (scenarios.length) {
      const created = scenarios.pop();
      if (created) await cleanupForumScenario(created);
    }
  });

  it("persists the source level from the selected forum and promotes its members", async () => {
    const created = await scenario({ level: "200" });
    const preview = await previewForumPromotion(superActor, {
      campusKey: "GK",
      familyId: created.familyId,
      fromLevel: "200",
      toLevel: "300",
    });
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;

    const result = await promoteForums(superActor, {
      campusKey: "GK",
      familyId: created.familyId,
      fromLevel: "200",
      toLevel: "300",
      previewToken: preview.previewToken,
      reason: created.token,
      confirmation: "PROMOTE FORUM",
    });

    expect(result.ok).toBe(true);
    expect((await prisma.campusFamily.findUniqueOrThrow({ where: { id: created.familyId } })).academicLevel).toBe("300");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: created.headId } })).academicLevel).toBe("300");
    expect(await auditCount(created, "forum.promote")).toBe(1);
    const heads = await prisma.familyHeadTerm.findMany({ where: { familyId: created.familyId, endedAt: null } });
    expect(heads.map((head) => head.userId)).toEqual([created.headId]);
  });

  it("rejects a stale preview when a member joins after preview", async () => {
    const created = await scenario({ level: "200" });
    const preview = await previewForumPromotion(superActor, {
      campusKey: "GK",
      familyId: created.familyId,
      fromLevel: "200",
      toLevel: "300",
    });
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;

    const lateMember = await prisma.user.create({
      data: {
        name: `QA Late Member ${created.token}`,
        email: `qa-late-${created.token}@example.com`,
        campusId: created.campusId,
        academicLevel: "200",
        status: "ACTIVE",
      },
    });
    created.memberIds.push(lateMember.id);
    await prisma.familyMembership.create({
      data: { familyId: created.familyId, userId: lateMember.id, role: "MEMBER", status: "ACTIVE" },
    });

    const result = await promoteForums(superActor, {
      campusKey: "GK",
      familyId: created.familyId,
      fromLevel: "200",
      toLevel: "300",
      previewToken: preview.previewToken,
      reason: created.token,
      confirmation: "PROMOTE FORUM",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("STATE_CHANGED");
    expect((await prisma.campusFamily.findUniqueOrThrow({ where: { id: created.familyId } })).academicLevel).toBe("200");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: created.headId } })).academicLevel).toBe("200");
    expect(await auditCount(created, "forum.promote")).toBe(0);
  });

  it("allows only one of two simultaneous promotions to change the forum", async () => {
    const created = await scenario({ level: "200", members: 2 });
    const results = await Promise.all([
      promoteForums(superActor, {
        campusKey: "GK",
        familyId: created.familyId,
        fromLevel: "200",
        toLevel: "300",
        reason: `${created.token}-a`,
        confirmation: "PROMOTE FORUM",
      }),
      promoteForums(superActor, {
        campusKey: "GK",
        familyId: created.familyId,
        fromLevel: "200",
        toLevel: "300",
        reason: `${created.token}-b`,
        confirmation: "PROMOTE FORUM",
      }),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    expect((await prisma.campusFamily.findUniqueOrThrow({ where: { id: created.familyId } })).academicLevel).toBe("300");
    const users = await prisma.user.findMany({ where: { id: { in: created.memberIds } }, select: { academicLevel: true } });
    expect(users.every((user) => user.academicLevel === "300")).toBe(true);
    expect(await auditCount(created, "forum.promote")).toBe(1);
  });

  it("allows only one of a simultaneous promotion and demotion", async () => {
    const created = await scenario({ level: "300", members: 2 });
    const results = await Promise.all([
      promoteForums(superActor, {
        campusKey: "GK",
        familyId: created.familyId,
        fromLevel: "300",
        toLevel: "400",
        reason: `${created.token}-promote`,
        confirmation: "PROMOTE FORUM",
      }),
      demoteForums(superActor, {
        campusKey: "GK",
        familyId: created.familyId,
        fromLevel: "300",
        toLevel: "200",
        reason: `${created.token}-demote`,
        confirmation: "DEMOTE FORUM",
      }),
    ]);

    expect(results.filter((result) => result.ok)).toHaveLength(1);
    const finalLevel = (await prisma.campusFamily.findUniqueOrThrow({ where: { id: created.familyId } })).academicLevel;
    expect(["400", "200"]).toContain(finalLevel);
    const auditTotal = (await auditCount(created, "forum.promote")) + (await auditCount(created, "forum.demote"));
    expect(auditTotal).toBe(1);
  });

  it("keeps the Family Head and awards FYB Cord to the same person, then ends FYB Cord on demotion", async () => {
    const created = await scenario({ level: "400", withHead: true });
    const promotion = await promoteForums(superActor, {
      campusKey: "GK",
      familyId: created.familyId,
      fromLevel: "400",
      toLevel: "500",
      reason: `${created.token}-promote`,
      confirmation: "PROMOTE FORUM",
    });
    expect(promotion.ok).toBe(true);

    const fyb = await prisma.userTag.findFirst({
      where: { userId: created.headId, familyId: created.familyId, tag: { key: "FYB_CORD" }, effectiveUntil: null },
    });
    const familyHead = await prisma.userTag.findFirst({
      where: { userId: created.headId, familyId: created.familyId, tag: { key: "FAMILY_HEAD" }, effectiveUntil: null },
    });
    expect(fyb).not.toBeNull();
    expect(familyHead).not.toBeNull();
    const heads = await prisma.familyHeadTerm.findMany({ where: { familyId: created.familyId, endedAt: null } });
    expect(heads.map((head) => head.userId)).toEqual([created.headId]);

    const preview = await previewForumDemotion(superActor, {
      campusKey: "GK",
      familyId: created.familyId,
      fromLevel: "500",
      toLevel: "400",
    });
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;
    const demotion = await demoteForums(superActor, {
      campusKey: "GK",
      familyId: created.familyId,
      fromLevel: "500",
      toLevel: "400",
      previewToken: preview.previewToken,
      reason: `${created.token}-demote`,
      confirmation: "DEMOTE FORUM",
    });
    expect(demotion.ok).toBe(true);

    const endedFyb = await prisma.userTag.findFirst({
      where: { userId: created.headId, familyId: created.familyId, tag: { key: "FYB_CORD" } },
    });
    expect(endedFyb?.effectiveUntil).not.toBeNull();
    const activeFamilyHead = await prisma.userTag.findFirst({
      where: { userId: created.headId, familyId: created.familyId, tag: { key: "FAMILY_HEAD" }, effectiveUntil: null },
    });
    expect(activeFamilyHead).not.toBeNull();
  });
});
