import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import {
  findMemberByNormalizedEmail,
  normalizeMemberEmail,
  transferMemberCampus,
} from "@/modules/members/member-identity.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("member identity integrity", () => {
  let gkId = "";
  let bossoId = "";
  let unitId = "";
  let userId = "";
  let memberRoleId = "";
  const email = `qa-identity-${suffix}@example.com`;

  beforeAll(async () => {
    const [gk, bosso, memberRole] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
      prisma.role.findUniqueOrThrow({ where: { key: "MEMBER" } }),
    ]);
    gkId = gk.id;
    bossoId = bosso.id;
    memberRoleId = memberRole.id;

    const unit = await prisma.unit.create({
      data: {
        campusId: gk.id,
        key: `QA_IDENTITY_${suffix}`,
        name: `QA Identity Unit ${suffix}`,
        headDesignation: "QA Identity Cord",
      },
    });
    unitId = unit.id;

    const user = await prisma.user.create({
      data: {
        name: `QA Identity Member ${suffix}`,
        email,
        emailVerified: true,
        campusId: gk.id,
        academicLevel: "200",
        department: "QA",
      },
    });
    userId = user.id;

    await Promise.all([
      prisma.unitMembership.create({ data: { unitId, userId } }),
      prisma.roleAssignment.create({
        data: { userId, roleId: memberRoleId, scopeType: "CAMPUS", campusId: gk.id },
      }),
    ]);
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { entityType: "User", entityId: userId } });
    await prisma.unitMembership.deleteMany({ where: { userId } });
    await prisma.roleAssignment.deleteMany({ where: { userId } });
    await prisma.user.deleteMany({ where: { id: userId } });
    if (unitId) await prisma.unit.deleteMany({ where: { id: unitId } });
  });

  it("normalizes email for identity lookup", () => {
    expect(normalizeMemberEmail("  QA-Identity@Example.COM ")).toBe("qa-identity@example.com");
  });

  it("updates the same member when moving GK to BOSSO", async () => {
    const result = await transferMemberCampus({ userId, campusId: bossoId, actorId: userId, reason: "QA transfer" });
    expect(result.ok).toBe(true);
    expect(result.changed).toBe(true);

    const members = await prisma.user.findMany({ where: { email } });
    expect(members).toHaveLength(1);
    expect(members[0]?.id).toBe(userId);
    expect(members[0]?.campusId).toBe(bossoId);

    const membership = await prisma.unitMembership.findUnique({
      where: { unitId_userId: { unitId, userId } },
    });
    expect(membership?.userId).toBe(userId);

    const role = await prisma.roleAssignment.findFirst({ where: { userId, roleId: memberRoleId } });
    expect(role?.campusId).toBe(bossoId);

    const audit = await prisma.auditLog.findFirst({
      where: { entityType: "User", entityId: userId, action: "member.campus.transfer" },
      orderBy: { createdAt: "desc" },
    });
    expect(audit).not.toBeNull();
  });

  it("moves the same member back from BOSSO to GK without creating a duplicate", async () => {
    const result = await transferMemberCampus({ userId, campusId: gkId, actorId: userId, reason: "QA return" });
    expect(result.ok).toBe(true);
    expect(result.changed).toBe(true);

    const members = await prisma.user.findMany({ where: { email } });
    expect(members).toHaveLength(1);
    expect(members[0]?.id).toBe(userId);
    expect(members[0]?.campusId).toBe(gkId);
  });

  it("is idempotent when the campus is unchanged", async () => {
    const before = await prisma.auditLog.count({ where: { entityId: userId, action: "member.campus.transfer" } });
    const result = await transferMemberCampus({ userId, campusId: gkId, actorId: userId, reason: "QA no-op" });
    expect(result.ok).toBe(true);
    expect(result.changed).toBe(false);
    const after = await prisma.auditLog.count({ where: { entityId: userId, action: "member.campus.transfer" } });
    expect(after).toBe(before);
  });

  it("does not create duplicates under concurrent campus updates", async () => {
    await Promise.all([
      transferMemberCampus({ userId, campusId: bossoId, actorId: userId, reason: "QA concurrent A" }),
      transferMemberCampus({ userId, campusId: gkId, actorId: userId, reason: "QA concurrent B" }),
    ]);
    const members = await prisma.user.findMany({ where: { email } });
    expect(members).toHaveLength(1);
    expect(members[0]?.id).toBe(userId);
  });

  it("enforces case-insensitive email uniqueness at the database", async () => {
    const found = await findMemberByNormalizedEmail(email.toUpperCase());
    expect(found?.id).toBe(userId);

    await expect(
      prisma.user.create({
        data: { name: `QA Duplicate ${suffix}`, email: email.toUpperCase(), campusId: gkId },
      }),
    ).rejects.toThrow();
  });
});
