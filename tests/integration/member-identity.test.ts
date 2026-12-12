import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import { transferMemberCampus } from "@/modules/members/campus-transfer.service";
import {
  findMemberByNormalizedEmail,
  findPotentialDuplicateMembers,
  normalizeMemberEmail,
} from "@/modules/members/member-identity.service";
import { findAccountByEmail } from "@/modules/registration/registration.service";
import type { Actor } from "@/lib/rbac/authorize";
import { PERMISSIONS } from "@/lib/rbac/permissions";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

/**
 * Regression suite for the duplicate-member bug: a campus change must always
 * rewrite the SAME immutable identity row. Campus is never part of the
 * identity key, GK and BOSSO stay distinct, and no code path may fork one
 * person into two member records.
 */
suite("member identity: campus transfer never duplicates a member", () => {
  let gkId = "";
  let bossoId = "";
  let memberId = "";
  let membershipUnitId = "";
  let membershipFamilyId = "";
  let familyIdentityId = "";
  const email = `qa-identity-${suffix}@example.com`;

  // Mirrors superAdminActor(): environment Super Admin with every permission.
  const systemActor: Actor = {
    id: "super_admin",
    status: "ACTIVE",
    gender: null,
    campusId: null,
    campusKey: null,
    isSuperAdmin: true,
    adminAssignmentId: null,
    tags: [],
    assignments: [
      {
        roleId: "env-super-admin",
        roleKey: "SUPER_ADMIN",
        scopeType: "SYSTEM",
        campusId: null,
        unitId: null,
        familyId: null,
        dcgGroupId: null,
        genderScope: null,
        effectiveFrom: new Date(0),
        effectiveUntil: null,
        permissions: [...PERMISSIONS],
      },
    ],
  };

  beforeAll(async () => {
    const [gk, bosso] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkId = gk.id;
    bossoId = bosso.id;

    const [unit, identity] = await Promise.all([
      prisma.unit.create({
        data: { campusId: gk.id, key: `QA_IDENT_${suffix}`, name: `QA Identity Unit ${suffix}`, headDesignation: "QA Identity Cord" },
      }),
      prisma.familyIdentity.create({ data: { name: `QA Identity Family ${suffix}` } }),
    ]);
    membershipUnitId = unit.id;
    familyIdentityId = identity.id;
    const family = await prisma.campusFamily.create({
      data: { familyIdentityId: identity.id, campusId: gk.id, academicLevel: "200" },
    });
    membershipFamilyId = family.id;

    const member = await prisma.user.create({
      data: {
        name: `QA Identity Member ${suffix}`,
        email,
        emailVerified: true,
        campusId: gk.id,
        academicLevel: "200",
        department: "QA",
        gender: "MALE",
      },
    });
    memberId = member.id;

    const memberRole = await prisma.role.findUniqueOrThrow({ where: { key: "MEMBER" } });
    await Promise.all([
      prisma.roleAssignment.create({
        data: { id: `member-${member.id}`, userId: member.id, roleId: memberRole.id, scopeType: "CAMPUS", campusId: gk.id },
      }),
      prisma.unitMembership.create({ data: { unitId: membershipUnitId, userId: member.id } }),
      prisma.familyMembership.create({ data: { familyId: family.id, userId: member.id } }),
    ]);
  });

  afterAll(async () => {
    await prisma.profileChangeHistory.deleteMany({ where: { userId: memberId } });
    await prisma.auditLog.deleteMany({ where: { entityId: memberId } });
    await prisma.roleAssignment.deleteMany({ where: { userId: memberId } });
    await prisma.unitMembership.deleteMany({ where: { userId: memberId } });
    await prisma.familyMembership.deleteMany({ where: { userId: memberId } });
    await prisma.user.deleteMany({ where: { id: memberId } });
    await prisma.campusFamily.deleteMany({ where: { id: membershipFamilyId } });
    await prisma.familyIdentity.deleteMany({ where: { id: familyIdentityId } });
    await prisma.unit.deleteMany({ where: { id: membershipUnitId } });
  });

  it("moves GK → BOSSO on the same row without creating a second record", async () => {
    const beforeCount = await prisma.user.count({ where: { email: { equals: email, mode: "insensitive" } } });
    expect(beforeCount).toBe(1);

    const result = await transferMemberCampus(systemActor, memberId, "BOSSO");
    expect(result).toMatchObject({ ok: true, changed: true, toCampusId: bossoId });

    const after = await prisma.user.findUnique({ where: { id: memberId } });
    expect(after?.id).toBe(memberId); // identity is immutable
    expect(after?.campusId).toBe(bossoId); // campus attribute updated in place
    expect(after?.email).toBe(email);

    const afterCount = await prisma.user.count({ where: { email: { equals: email, mode: "insensitive" } } });
    expect(afterCount).toBe(1);
  });

  it("preserves relationships across the transfer", async () => {
    const [unitMemberships, familyMemberships, roleAssignments] = await Promise.all([
      prisma.unitMembership.count({ where: { userId: memberId, unitId: membershipUnitId } }),
      prisma.familyMembership.count({ where: { userId: memberId, familyId: membershipFamilyId } }),
      prisma.roleAssignment.findMany({ where: { userId: memberId } }),
    ]);
    expect(unitMemberships).toBe(1);
    expect(familyMemberships).toBe(1);
    expect(roleAssignments).toHaveLength(1);
    expect(roleAssignments[0]?.id).toBe(`member-${memberId}`);
    expect(roleAssignments[0]?.campusId).toBe(bossoId); // scope follows the member
  });

  it("keeps GK and BOSSO distinct and supports repeated transfers back", async () => {
    expect(gkId).not.toBe(bossoId);

    const again = await transferMemberCampus(systemActor, memberId, "BOSSO");
    expect(again).toMatchObject({ ok: true, changed: false }); // idempotent

    const back = await transferMemberCampus(systemActor, memberId, "GK");
    expect(back).toMatchObject({ ok: true, changed: true, toCampusId: gkId });

    const rows = await prisma.user.findMany({ where: { email: { equals: email, mode: "insensitive" } } });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.id).toBe(memberId);
    expect(rows[0]?.campusId).toBe(gkId);
  });

  it("rejects invalid campuses and unauthorized actors", async () => {
    const badCampus = await transferMemberCampus(systemActor, memberId, "NOWHERE");
    expect(badCampus).toEqual({ ok: false, reason: "INVALID_CAMPUS" });

    const missing = await transferMemberCampus(systemActor, "missing-user-id", "BOSSO");
    expect(missing).toEqual({ ok: false, reason: "NOT_FOUND" });

    const noPower: Actor = {
      id: "qa-bystander",
      status: "ACTIVE",
      gender: "MALE",
      campusId: bossoId,
      campusKey: "BOSSO",
      isSuperAdmin: false,
      assignments: [],
      tags: [],
    };
    const forbidden = await transferMemberCampus(noPower, memberId, "BOSSO");
    expect(forbidden).toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("survives concurrent transfers with exactly one identity row", async () => {
    const results = await Promise.all([
      transferMemberCampus(systemActor, memberId, "BOSSO"),
      transferMemberCampus(systemActor, memberId, "GK"),
      transferMemberCampus(systemActor, memberId, "BOSSO"),
    ]);
    for (const result of results) expect(result.ok).toBe(true);

    const rows = await prisma.user.findMany({ where: { email: { equals: email, mode: "insensitive" } } });
    expect(rows).toHaveLength(1);
    expect([gkId, bossoId]).toContain(rows[0]?.campusId);
    const finalCount = await prisma.user.count({ where: { id: memberId } });
    expect(finalCount).toBe(1);
  });

  it("records an audit trail and profile history for every campus change", async () => {
    const [audits, history] = await Promise.all([
      prisma.auditLog.count({ where: { entityId: memberId, action: "member.campus_transfer" } }),
      prisma.profileChangeHistory.count({ where: { userId: memberId, field: "campus" } }),
    ]);
    expect(audits).toBeGreaterThanOrEqual(3); // GK→BOSSO, BOSSO→GK, concurrency legs
    expect(history).toBeGreaterThanOrEqual(3);
  });
});

suite("registration email uniqueness is case-insensitive", () => {
  const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const mixedCaseEmail = `Qa.Case.${suffix}@Example.COM`;
  let userId = "";

  beforeAll(async () => {
    const gk = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    const user = await prisma.user.create({
      data: {
        name: `QA Case Member ${suffix}`,
        email: mixedCaseEmail,
        emailVerified: true,
        campusId: gk.id,
        academicLevel: "100",
        department: "QA",
        gender: "FEMALE",
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("finds an existing account regardless of case (sign-up guard)", async () => {
    const lower = await findAccountByEmail(mixedCaseEmail.toLowerCase());
    expect(lower?.id).toBe(userId);

    const upper = await findAccountByEmail(mixedCaseEmail.toUpperCase());
    expect(upper?.id).toBe(userId);

    const spaced = await findAccountByEmail(`  ${mixedCaseEmail.toLowerCase()}  `);
    expect(spaced?.id).toBe(userId);
  });

  it("returns null for unknown accounts", async () => {
    const missing = await findAccountByEmail(`nobody-${suffix}@example.com`);
    expect(missing).toBeNull();
    const empty = await findAccountByEmail("   ");
    expect(empty).toBeNull();
  });

  it("normalizes member emails before lookup", () => {
    expect(normalizeMemberEmail("  QA-Identity@Example.COM ")).toBe("qa-identity@example.com");
    expect(normalizeMemberEmail("   ")).toBe("");
  });

  it("exposes the same identity through the normalized lookup service", async () => {
    const found = await findMemberByNormalizedEmail(` ${mixedCaseEmail.toUpperCase()} `);
    expect(found?.id).toBe(userId);
    expect(found?.campus?.key).toBe("GK");
  });

  it("enforces case-insensitive uniqueness at the database", async () => {
    await expect(
      prisma.user.create({
        data: {
          name: `QA Duplicate ${suffix}`,
          email: mixedCaseEmail.toUpperCase(),
          emailVerified: true,
          campusId: (await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } })).id,
        },
      }),
    ).rejects.toThrow();
  });

  it("reports duplicate groups as evidence without merging identities", async () => {
    const groups = await findPotentialDuplicateMembers();
    expect(groups.find((group) => group.normalizedEmail === mixedCaseEmail.toLowerCase())).toBeUndefined();
    for (const group of groups) expect(group.members.length).toBeGreaterThan(1);
  });
});
