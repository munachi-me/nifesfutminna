import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import { demoteForums, previewForumDemotion, promoteForums, previewForumPromotion } from "@/modules/membership/forum.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const superActor: Actor = {
  id: "forum-promotion-super",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [{
    roleId: "qa-forum-super",
    roleKey: "SUPER_ADMIN",
    scopeType: "SYSTEM",
    permissions: ["members:manage", "families:reassign"] as PermissionKey[],
  }],
};

suite("forum promotion", () => {
  let gkId = "";
  let identityId = "";
  let gkFamilyId = "";
  let bossoFamilyId = "";
  let gkHeadId = "";
  let bossoMemberId = "";

  beforeAll(async () => {
    const [gk, bosso] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkId = gk.id;
    const identity = await prisma.familyIdentity.create({ data: { name: `QA Forum ${suffix}`, isPlaceholder: true } });
    identityId = identity.id;
    const [gkFamily, bossoFamily] = await Promise.all([
      prisma.campusFamily.create({ data: { familyIdentityId: identity.id, campusId: gk.id, academicLevel: "200" } }),
      prisma.campusFamily.create({ data: { familyIdentityId: identity.id, campusId: bosso.id, academicLevel: "200" } }),
    ]);
    gkFamilyId = gkFamily.id;
    bossoFamilyId = bossoFamily.id;
    const [head, bossoMember] = await Promise.all([
      prisma.user.create({ data: { name: `QA Family LC ${suffix}`, email: `qa-forum-head-${suffix}@example.com`, campusId: gk.id, academicLevel: "200", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: `QA Bosso Member ${suffix}`, email: `qa-bosso-forum-${suffix}@example.com`, campusId: bosso.id, academicLevel: "200", status: "ACTIVE" } }),
    ]);
    gkHeadId = head.id;
    bossoMemberId = bossoMember.id;
    await Promise.all([
      prisma.familyMembership.create({ data: { familyId: gkFamily.id, userId: head.id, role: "HEAD" } }),
      prisma.familyHeadTerm.create({ data: { familyId: gkFamily.id, userId: head.id } }),
      prisma.familyMembership.create({ data: { familyId: bossoFamily.id, userId: bossoMember.id } }),
    ]);
  });

  afterAll(async () => {
    await prisma.userTag.deleteMany({ where: { userId: { in: [gkHeadId, bossoMemberId] } } });
    await prisma.familyHeadTerm.deleteMany({ where: { familyId: { in: [gkFamilyId, bossoFamilyId] } } });
    await prisma.familyMembership.deleteMany({ where: { familyId: { in: [gkFamilyId, bossoFamilyId] } } });
    await prisma.auditLog.deleteMany({ where: { action: { in: ["forum.promote", "forum.demote"] }, entityId: gkId } });
    await prisma.user.deleteMany({ where: { id: { in: [gkHeadId, bossoMemberId] } } });
    await prisma.campusFamily.deleteMany({ where: { familyIdentityId: identityId } });
    await prisma.familyIdentity.deleteMany({ where: { id: identityId } });
  });

  it("previews the forum and its members without changing any level", async () => {
    const preview = await previewForumPromotion(superActor, { campusKey: "GK", fromLevel: "200", toLevel: "300", familyId: gkFamilyId });
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;
    expect(preview.families).toHaveLength(1);
    expect(preview.families[0]?.name).toBe(`QA Forum ${suffix}`);
    expect(preview.promotable).toBe(1);
    expect((await prisma.campusFamily.findUniqueOrThrow({ where: { id: gkFamilyId } })).academicLevel).toBe("200");
  });

  it("advances one campus forum without touching the other campus", async () => {
    const result = await promoteForums(superActor, {
      campusKey: "GK",
      fromLevel: "200",
      toLevel: "300",
      familyId: gkFamilyId,
      reason: "QA forum promotion",
      confirmation: "PROMOTE FORUM",
    });
    expect(result.ok).toBe(true);
    expect((await prisma.campusFamily.findUniqueOrThrow({ where: { id: gkFamilyId } })).academicLevel).toBe("300");
    expect((await prisma.campusFamily.findUniqueOrThrow({ where: { id: bossoFamilyId } })).academicLevel).toBe("200");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: gkHeadId } })).academicLevel).toBe("300");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: bossoMemberId } })).academicLevel).toBe("200");
  });

  it("keeps the Family Head and awards FYB Cord to the same person at 500L", async () => {
    await promoteForums(superActor, { campusKey: "GK", fromLevel: "300", toLevel: "400", familyId: gkFamilyId, reason: "QA 300 to 400", confirmation: "PROMOTE FORUM" });
    await promoteForums(superActor, { campusKey: "GK", fromLevel: "400", toLevel: "500", familyId: gkFamilyId, reason: "QA 400 to 500", confirmation: "PROMOTE FORUM" });

    const heads = await prisma.familyHeadTerm.findMany({ where: { familyId: gkFamilyId, endedAt: null } });
    expect(heads).toHaveLength(1);
    expect(heads[0]?.userId).toBe(gkHeadId);
    const fyb = await prisma.userTag.findFirst({ where: { userId: gkHeadId, tag: { key: "FYB_CORD" }, effectiveUntil: null } });
    expect(fyb).not.toBeNull();
    expect(fyb?.familyId).toBe(gkFamilyId);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: gkHeadId } })).academicLevel).toBe("500");
  });

  it("rejects a campus-scoped administrator promoting another campus", async () => {
    const gkAdmin: Actor = {
      id: "qa-gk-president",
      status: "ACTIVE",
      campusId: gkId,
      assignments: [{
        roleId: "qa-gk-president-role",
        roleKey: "CAMPUS_PRESIDENT",
        scopeType: "CAMPUS",
        campusId: gkId,
        permissions: ["members:manage", "families:reassign"] as PermissionKey[],
      }],
    };
    const result = await promoteForums(gkAdmin, { campusKey: "BOSSO", fromLevel: "200", toLevel: "300", reason: "QA cross-campus attempt", confirmation: "PROMOTE FORUM" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("FORBIDDEN");
  });
  it("previews and reverses a promotion without changing forum identity or history", async () => {
    const preview = await previewForumDemotion(superActor, { campusKey: "GK", fromLevel: "500", toLevel: "400", familyId: gkFamilyId });
    expect(preview.ok).toBe(true);
    if (!preview.ok) return;
    expect(preview.action).toBe("demote");
    expect(preview.memberCount).toBe(1);
    expect(preview.families[0]?.id).toBe(gkFamilyId);

    const result = await demoteForums(superActor, {
      campusKey: "GK",
      fromLevel: "500",
      toLevel: "400",
      familyId: gkFamilyId,
      reason: "QA forum demotion",
      confirmation: "DEMOTE FORUM",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.demoted).toBe(1);

    const family = await prisma.campusFamily.findUniqueOrThrow({ where: { id: gkFamilyId } });
    expect(family.id).toBe(gkFamilyId);
    expect(family.familyIdentityId).toBe(identityId);
    expect(family.academicLevel).toBe("400");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: gkHeadId } })).academicLevel).toBe("400");
    const heads = await prisma.familyHeadTerm.findMany({ where: { familyId: gkFamilyId, endedAt: null } });
    expect(heads).toHaveLength(1);
    expect(heads[0]?.userId).toBe(gkHeadId);

    const audit = await prisma.auditLog.findFirst({
      where: { action: "forum.demote", entityId: gkId },
      orderBy: { createdAt: "desc" },
    });
    expect(audit?.reason).toBe("QA forum demotion");
    expect(audit?.before).toMatchObject({ level: "500" });
    expect(audit?.after).toMatchObject({ level: "400", demoted: 1 });
  });

  it("rejects an unauthorized demotion and a second demotion of the same forum", async () => {
    const gkAdmin: Actor = {
      id: "qa-gk-president-demote",
      status: "ACTIVE",
      campusId: gkId,
      assignments: [{
        roleId: "qa-gk-president-demote-role",
        roleKey: "CAMPUS_PRESIDENT",
        scopeType: "CAMPUS",
        campusId: gkId,
        permissions: ["members:manage", "families:reassign"] as PermissionKey[],
      }],
    };
    const forbidden = await demoteForums(gkAdmin, {
      campusKey: "BOSSO",
      fromLevel: "500",
      toLevel: "400",
      familyId: bossoFamilyId,
      reason: "QA cross-campus demotion",
      confirmation: "DEMOTE FORUM",
    });
    expect(forbidden.ok).toBe(false);
    if (!forbidden.ok) expect(forbidden.reason).toBe("FORBIDDEN");

    const repeated = await demoteForums(superActor, {
      campusKey: "GK",
      fromLevel: "500",
      toLevel: "400",
      familyId: gkFamilyId,
      reason: "QA repeated demotion",
      confirmation: "DEMOTE FORUM",
    });
    expect(repeated.ok).toBe(false);
    if (!repeated.ok) expect(repeated.reason).toBe("SOURCE_FORUM_NOT_FOUND");
  });

});
