import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getCampusPrisma } from "@/lib/db/client";
import { listDirectoryMembers } from "@/modules/members/member-directory.service";
import { memberClassifications, memberPositions } from "@/modules/members/member-positions";

const suite = process.env.DATABASE_URL_POOLED_A || process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("position-based leadership search", () => {
  const gk = getCampusPrisma("GK");
  const bosso = getCampusPrisma("BOSSO");
  const userIds: string[] = [];
  const unitIds: string[] = [];
  const familyIds: string[] = [];
  const identityIds: string[] = [];
  const positionIds: string[] = [];

  let gkId = "";
  let bossoId = "";
  let presidentId = "";
  let gkHeadId = "";
  let gkExecId = "";
  let familyHeadId = "";
  let familyExecId = "";
  let ordinary300Id = "";
  let bossoHeadId = "";

  beforeAll(async () => {
    const [gkCampus, bossoCampus] = await Promise.all([
      gk.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      bosso.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkId = gkCampus.id;
    bossoId = bossoCampus.id;

    const [gkUnit, bossoUnit] = await Promise.all([
      gk.unit.create({
        data: {
          campusId: gkId,
          key: `QA_PRAYER_${suffix}`,
          name: `QA Prayer ${suffix}`,
          headDesignation: "QA Prayer Cord",
        },
      }),
      bosso.unit.create({
        data: {
          campusId: bossoId,
          key: `QA_BOSSO_PRAYER_${suffix}`,
          name: `QA Bosso Prayer ${suffix}`,
          headDesignation: "QA Bosso Prayer Cord",
        },
      }),
    ]);
    unitIds.push(gkUnit.id, bossoUnit.id);

    const identity = await gk.familyIdentity.create({ data: { name: `QA Level Family ${suffix}` } });
    identityIds.push(identity.id);
    const family = await gk.campusFamily.create({
      data: { familyIdentityId: identity.id, campusId: gkId, academicLevel: "300" },
    });
    familyIds.push(family.id);

    const position = await gk.campusLeadershipPosition.create({
      data: { campusId: gkId, key: `QA_PRESIDENT_${suffix}`, title: "QA President", sortOrder: 99 },
    });
    positionIds.push(position.id);

    const base = { emailVerified: true, campusId: gkId, department: "QA Leadership", academicLevel: "300" };
    const [president, head, exec, familyHead, familyExec, ordinary300, bossoHead] = await Promise.all([
      gk.user.create({ data: { ...base, name: `QA President ${suffix}`, email: `qa-president-${suffix}@example.com`, gender: "MALE", phone: "08030000001" } }),
      gk.user.create({ data: { ...base, name: `QA Prayer Head ${suffix}`, email: `qa-prayer-head-${suffix}@example.com`, gender: "FEMALE" } }),
      gk.user.create({ data: { ...base, name: `QA Unit Exco ${suffix}`, email: `qa-unit-exco-${suffix}@example.com`, gender: "MALE", phone: "08030000002" } }),
      gk.user.create({ data: { ...base, name: `QA Level Cord ${suffix}`, email: `qa-level-cord-${suffix}@example.com`, gender: "FEMALE" } }),
      gk.user.create({ data: { ...base, name: `QA Family Exco ${suffix}`, email: `qa-family-exco-${suffix}@example.com`, gender: "MALE" } }),
      gk.user.create({ data: { ...base, name: `QA Ordinary 300 ${suffix}`, email: `qa-ordinary-300-${suffix}@example.com`, gender: "MALE" } }),
      bosso.user.create({
        data: {
          ...base,
          campusId: bossoId,
          name: `QA Bosso Head ${suffix}`,
          email: `qa-bosso-head-${suffix}@example.com`,
          gender: "MALE",
        },
      }),
    ]);
    presidentId = president.id;
    gkHeadId = head.id;
    gkExecId = exec.id;
    familyHeadId = familyHead.id;
    familyExecId = familyExec.id;
    ordinary300Id = ordinary300.id;
    bossoHeadId = bossoHead.id;
    userIds.push(president.id, head.id, exec.id, familyHead.id, familyExec.id, ordinary300.id, bossoHead.id);

    await Promise.all([
      gk.leadershipAssignment.create({ data: { positionId: position.id, userId: president.id } }),
      gk.unitMembership.create({ data: { unitId: gkUnit.id, userId: head.id, role: "HEAD" } }),
      gk.unitMembership.create({
        data: { unitId: gkUnit.id, userId: exec.id, role: "EXECUTIVE", positionTitle: "Assistant Prayer Cord" },
      }),
      gk.familyMembership.create({ data: { familyId: family.id, userId: familyHead.id, role: "HEAD" } }),
      gk.familyHeadTerm.create({ data: { familyId: family.id, userId: familyHead.id } }),
      gk.familyMembership.create({
        data: { familyId: family.id, userId: familyExec.id, role: "EXECUTIVE", positionTitle: "Family Prayer Coordinator" },
      }),
      gk.familyMembership.create({ data: { familyId: family.id, userId: ordinary300.id } }),
      bosso.unitMembership.create({ data: { unitId: bossoUnit.id, userId: bossoHead.id, role: "HEAD" } }),
    ]);
  });

  afterAll(async () => {
    await Promise.all([
      gk.leadershipAssignment.deleteMany({ where: { positionId: { in: positionIds } } }),
      gk.unitMembership.deleteMany({ where: { userId: { in: userIds } } }),
      gk.familyMembership.deleteMany({ where: { userId: { in: userIds } } }),
      gk.familyHeadTerm.deleteMany({ where: { userId: { in: userIds } } }),
      bosso.unitMembership.deleteMany({ where: { userId: { in: userIds } } }),
    ]);
    await Promise.all([
      gk.user.deleteMany({ where: { id: { in: userIds } } }),
      bosso.user.deleteMany({ where: { id: { in: userIds } } }),
    ]);
    await Promise.all([
      gk.campusLeadershipPosition.deleteMany({ where: { id: { in: positionIds } } }),
      gk.campusFamily.deleteMany({ where: { id: { in: familyIds } } }),
      gk.familyIdentity.deleteMany({ where: { id: { in: identityIds } } }),
    ]);
    await Promise.all([
      gk.unit.deleteMany({ where: { id: { in: unitIds } } }),
      bosso.unit.deleteMany({ where: { id: { in: unitIds } } }),
    ]);
  });

  it("finds a campus position by title and partial case-insensitive text", async () => {
    const byTitle = await listDirectoryMembers({ q: "QA President", campusKey: "GK" });
    const byPartial = await listDirectoryMembers({ q: "qa pres", campusKey: "GK" });
    expect(byTitle.members.map((member) => member.id)).toContain(presidentId);
    expect(byPartial.members.map((member) => member.id)).toContain(presidentId);
  });

  it("finds a unit head by the official unit position", async () => {
    const result = await listDirectoryMembers({ q: "QA Prayer Cord", campusKey: "GK" });
    expect(result.members.map((member) => member.id)).toContain(gkHeadId);
    expect(memberPositions(result.members.find((member) => member.id === gkHeadId)!)).toContain("QA Prayer Cord");
  });

  it("finds other unit executives by their actual position and Unit Exco classification", async () => {
    const byPosition = await listDirectoryMembers({ q: "Assistant Prayer Cord", campusKey: "GK" });
    const byClassification = await listDirectoryMembers({ q: "Unit Exco", campusKey: "GK", classification: "UNIT_EXCO" });
    expect(byPosition.members.map((member) => member.id)).toContain(gkExecId);
    expect(byClassification.members.map((member) => member.id)).toContain(gkExecId);
    expect(byClassification.members.map((member) => member.id)).not.toContain(gkHeadId);
    expect(memberClassifications(byPosition.members.find((member) => member.id === gkExecId)!)).toEqual(["Unit Exco"]);
  });

  it("finds a Level Cord by 300L Cord without returning ordinary 300L members", async () => {
    const result = await listDirectoryMembers({ q: "300L Cord", campusKey: "GK" });
    const ids = result.members.map((member) => member.id);
    expect(ids).toContain(familyHeadId);
    expect(ids).not.toContain(ordinary300Id);
    expect(memberPositions(result.members.find((member) => member.id === familyHeadId)!)).toEqual(["300L Cord"]);
  });

  it("finds family executives by position and Family Exco classification", async () => {
    const byPosition = await listDirectoryMembers({ q: "Family Prayer Coordinator", campusKey: "GK" });
    const byClassification = await listDirectoryMembers({ q: "Family Exco", campusKey: "GK", classification: "FAMILY_EXCO" });
    expect(byPosition.members.map((member) => member.id)).toContain(familyExecId);
    expect(byClassification.members.map((member) => member.id)).toContain(familyExecId);
    expect(byClassification.members.map((member) => member.id)).not.toContain(familyHeadId);
  });

  it("classifies a unit head as Campus Exco and Unit Head", async () => {
    const result = await listDirectoryMembers({ q: "QA Prayer Head", campusKey: "GK" });
    expect(memberClassifications(result.members[0]!)).toEqual(["Campus Exco", "Unit Head"]);
  });

  it("keeps campus-specific search isolated and merges both campuses for all-campus search", async () => {
    const gkOnly = await listDirectoryMembers({ q: "QA Bosso Prayer Cord", campusKey: "GK" });
    const bossoOnly = await listDirectoryMembers({ q: "QA Bosso Prayer Cord", campusKey: "BOSSO" });
    const all = await listDirectoryMembers({ q: "QA Bosso Prayer Cord" });
    expect(gkOnly.members.map((member) => member.id)).not.toContain(bossoHeadId);
    expect(bossoOnly.members.map((member) => member.id)).toContain(bossoHeadId);
    expect(all.members.map((member) => member.id)).toContain(bossoHeadId);
  });

  it("does not expose phone numbers for unit executives", async () => {
    const result = await listDirectoryMembers({ q: "QA Unit Exco", campusKey: "GK" });
    const member = result.members.find((item) => item.id === gkExecId);
    expect(member).toBeDefined();
    expect("phone" in member!).toBe(false);
  });
});
