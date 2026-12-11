import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import { getDirectoryMember, listDirectoryMembers } from "@/modules/members/member-directory.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("member directory privacy and scoping", () => {
  let gkId = "";
  let unitId = "";
  let familyId = "";
  let identityId = "";
  let visibleId = "";
  const userIds: string[] = [];

  beforeAll(async () => {
    const [gk, bosso] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkId = gk.id;

    const [unit, identity] = await Promise.all([
      prisma.unit.create({
        data: { campusId: gk.id, key: `QA_DIR_${suffix}`, name: `QA Directory Unit ${suffix}`, headDesignation: "QA Directory Cord" },
      }),
      prisma.familyIdentity.create({ data: { name: `QA Directory Family ${suffix}` } }),
    ]);
    unitId = unit.id;
    identityId = identity.id;
    const family = await prisma.campusFamily.create({
      data: { familyIdentityId: identity.id, campusId: gk.id, academicLevel: "200" },
    });
    familyId = family.id;

    const base = { emailVerified: true, campusId: gk.id, academicLevel: "200", department: "QA" };
    const [visible, bossoUser, unverified, graduated, suspended] = await Promise.all([
      prisma.user.create({ data: { ...base, name: `QA Directory Visible ${suffix}`, email: `qa-dir-visible-${suffix}@example.com`, gender: "MALE" } }),
      prisma.user.create({ data: { ...base, name: `QA Directory Bosso ${suffix}`, email: `qa-dir-bosso-${suffix}@example.com`, campusId: bosso.id } }),
      prisma.user.create({ data: { ...base, name: `QA Directory Unverified ${suffix}`, email: `qa-dir-unverified-${suffix}@example.com`, emailVerified: false } }),
      prisma.user.create({ data: { ...base, name: `QA Directory Graduate ${suffix}`, email: `qa-dir-graduate-${suffix}@example.com`, isGraduate: true } }),
      prisma.user.create({ data: { ...base, name: `QA Directory Suspended ${suffix}`, email: `qa-dir-suspended-${suffix}@example.com`, status: "SUSPENDED" } }),
    ]);
    visibleId = visible.id;
    userIds.push(visible.id, bossoUser.id, unverified.id, graduated.id, suspended.id);

    await Promise.all([
      prisma.unitMembership.create({ data: { unitId, userId: visible.id } }),
      prisma.familyMembership.create({ data: { familyId, userId: visible.id } }),
    ]);
  });

  afterAll(async () => {
    await prisma.unitMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.familyMembership.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    if (familyId) await prisma.campusFamily.deleteMany({ where: { id: familyId } });
    if (unitId) await prisma.unit.deleteMany({ where: { id: unitId } });
    if (identityId) await prisma.familyIdentity.deleteMany({ where: { id: identityId } });
  });

  it("returns active student members regardless of email verification", async () => {
    const { members } = await listDirectoryMembers({ q: `QA Directory` });
    const names = members.map((member) => member.name);
    expect(names).toContain(`QA Directory Visible ${suffix}`);
    expect(names).toContain(`QA Directory Bosso ${suffix}`);
    expect(names).toContain(`QA Directory Unverified ${suffix}`);
    expect(names).not.toContain(`QA Directory Graduate ${suffix}`);
    expect(names).not.toContain(`QA Directory Suspended ${suffix}`);
  });

  it("does not select private contact fields", async () => {
    const { members } = await listDirectoryMembers({ q: `QA Directory Visible ${suffix}` });
    expect(members).toHaveLength(1);
    const member = members[0];
    if (!member) throw new Error("Expected a directory member");
    expect("email" in member).toBe(false);
    expect("phone" in member).toBe(false);
    expect("matricNumber" in member).toBe(false);
  });

  it("isolates the directory by campus", async () => {
    const { members } = await listDirectoryMembers({ q: "QA Directory", campusId: gkId });
    expect(new Set(members.map((member) => member.name))).toEqual(new Set([`QA Directory Visible ${suffix}`, `QA Directory Unverified ${suffix}`]));
  });

  it("filters by family and unit within the directory", async () => {
    const byFamily = await listDirectoryMembers({ q: "QA Directory", familyId });
    const byUnit = await listDirectoryMembers({ q: "QA Directory", unitId });
    expect(byFamily.members.map((member) => member.id)).toEqual([visibleId]);
    expect(byUnit.members.map((member) => member.id)).toEqual([visibleId]);
  });

  it("returns a safe detail record for an active unverified member", async () => {
    const detail = await getDirectoryMember(visibleId);
    expect(detail?.name).toBe(`QA Directory Visible ${suffix}`);
    expect(detail && "email" in detail).toBe(false);
    expect(detail && "phone" in detail).toBe(false);
    const unverified = await prisma.user.findFirstOrThrow({ where: { name: `QA Directory Unverified ${suffix}` } });
    const unverifiedDetail = await getDirectoryMember(unverified.id);
    expect(unverifiedDetail?.name).toBe(`QA Directory Unverified ${suffix}`);
    expect(unverifiedDetail && "email" in unverifiedDetail).toBe(false);
  });
});
