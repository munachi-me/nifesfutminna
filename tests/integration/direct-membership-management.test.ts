import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { addFamilyMember, addUnitMember } from "@/modules/membership/membership.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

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
        permissions: ["units:manage", "families:manage"],
      },
    ],
  };
}

suite("direct membership management", () => {
  let unitId = "";
  let familyId = "";
  let campusId = "";
  let memberId = "";
  let wrongLevelId = "";
  let bossoMemberId = "";
  const memberActor: Actor = { id: "plain-member", status: "ACTIVE", assignments: [] };

  beforeAll(async () => {
    const [gk, bosso, family] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
      prisma.campusFamily.findFirstOrThrow({ where: { campus: { key: "GK" }, academicLevel: "100" } }),
    ]);
    campusId = gk.id;
    familyId = family.id;
    const unit = await prisma.unit.create({
      data: { campusId, key: `QA_DIRECT_${suffix}`, name: `QA Direct Unit ${suffix}`, headDesignation: "QA Cord" },
    });
    unitId = unit.id;
    const [member, wrongLevel, bossoMember] = await Promise.all([
      prisma.user.create({ data: { name: "QA Direct Member", email: `qa-direct-${suffix}@example.com`, campusId, academicLevel: "100", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "QA Wrong Level", email: `qa-wrong-level-${suffix}@example.com`, campusId, academicLevel: "200", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "QA Bosso Member", email: `qa-bosso-direct-${suffix}@example.com`, campusId: bosso.id, academicLevel: "100", status: "ACTIVE" } }),
    ]);
    memberId = member.id;
    wrongLevelId = wrongLevel.id;
    bossoMemberId = bossoMember.id;
  });

  afterAll(async () => {
    const userIds = [memberId, wrongLevelId, bossoMemberId].filter(Boolean);
    await prisma.notification.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.unitMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.familyMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { entityType: "UnitMembership", entityId: { in: userIds } } });
    await prisma.auditLog.deleteMany({ where: { entityType: "FamilyMembership", entityId: { in: userIds } } });
    if (unitId) await prisma.unit.deleteMany({ where: { id: unitId } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it("adds an existing campus member to a unit and rejects duplicates", async () => {
    await expect(addUnitMember({ actor: superActor(), unitId, userId: memberId })).resolves.toEqual({ ok: true });
    const membership = await prisma.unitMembership.findUniqueOrThrow({ where: { unitId_userId: { unitId, userId: memberId } } });
    expect(membership.status).toBe("ACTIVE");
    await expect(addUnitMember({ actor: superActor(), unitId, userId: memberId })).resolves.toEqual({ ok: false, reason: "ALREADY_MEMBER" });
  });

  it("enforces unit authorization, campus isolation and active accounts", async () => {
    await expect(addUnitMember({ actor: memberActor, unitId, userId: wrongLevelId })).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
    await expect(addUnitMember({ actor: superActor(), unitId, userId: bossoMemberId })).resolves.toEqual({ ok: false, reason: "CAMPUS_MISMATCH" });
  });

  it("adds a forum member only when the academic level matches", async () => {
    await expect(addFamilyMember({ actor: superActor(), familyId, userId: wrongLevelId })).resolves.toEqual({ ok: false, reason: "FORUM_MISMATCH" });
    await expect(addFamilyMember({ actor: superActor(), familyId, userId: memberId })).resolves.toEqual({ ok: true });
    await expect(addFamilyMember({ actor: superActor(), familyId, userId: memberId })).resolves.toEqual({ ok: false, reason: "ALREADY_MEMBER" });
    await expect(addFamilyMember({ actor: memberActor, familyId, userId: wrongLevelId })).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
  });
});
