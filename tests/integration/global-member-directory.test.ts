import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { getCampusPrisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { searchMembersDirectory } from "@/modules/members/member.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("global member directory", () => {
  const gkDb = getCampusPrisma("GK");
  const bossoDb = getCampusPrisma("BOSSO");
  let gkCampusId = "";
  let bossoCampusId = "";
  let gkUserId = "";
  let bossoUserId = "";

  beforeAll(async () => {
    const [gk, bosso] = await Promise.all([
      gkDb.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      bossoDb.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkCampusId = gk.id;
    bossoCampusId = bosso.id;
    const [gkUser, bossoUser] = await Promise.all([
      gkDb.user.create({
        data: {
          name: `QA Global GK ${suffix}`,
          email: `qa-global-gk-${suffix}@example.com`,
          campusId: gk.id,
          academicLevel: "200",
          department: "QA",
          emailVerified: true,
        },
      }),
      bossoDb.user.create({
        data: {
          name: `QA Global Bosso ${suffix}`,
          email: `qa-global-bosso-${suffix}@example.com`,
          campusId: bosso.id,
          academicLevel: "300",
          department: "QA",
          emailVerified: true,
        },
      }),
    ]);
    gkUserId = gkUser.id;
    bossoUserId = bossoUser.id;
  });

  afterAll(async () => {
    await Promise.all([
      gkDb.user.deleteMany({ where: { id: gkUserId } }),
      bossoDb.user.deleteMany({ where: { id: bossoUserId } }),
    ]);
  });

  function superActor(): Actor {
    return {
      id: "super_admin",
      status: "ACTIVE",
      gender: null,
      campusId: null,
      campusKey: null,
      isSuperAdmin: true,
      assignments: [{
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
        permissions: ["members:read", "members:read.contact"],
      }],
      tags: [],
    };
  }

  function gkCampusActor(): Actor {
    return {
      id: "gk-admin",
      status: "ACTIVE",
      gender: "MALE",
      campusId: gkCampusId,
      campusKey: "GK",
      assignments: [{
        roleId: "gk-campus",
        roleKey: "CAMPUS_PRESIDENT",
        scopeType: "CAMPUS",
        campusId: gkCampusId,
        unitId: null,
        familyId: null,
        dcgGroupId: null,
        genderScope: null,
        effectiveFrom: new Date(0),
        effectiveUntil: null,
        permissions: ["members:read"],
      }],
      tags: [],
    };
  }

  it("returns members from both campus databases for the Super Administrator", async () => {
    const result = await searchMembersDirectory(superActor(), { search: suffix, sortBy: "campus", sortDir: "asc" });
    expect(result.total).toBe(2);
    expect(result.unavailableCampuses).toEqual([]);
    expect(result.members.map((member) => member.id).sort()).toEqual([gkUserId, bossoUserId].sort());
    expect(result.members.find((member) => member.id === gkUserId)?.campusKey).toBe("GK");
    expect(result.members.find((member) => member.id === bossoUserId)?.campusKey).toBe("BOSSO");
    expect(result.members.every((member) => "email" in member)).toBe(true);
    expect(result.members.every((member) => !("password" in member))).toBe(true);
  });

  it("does not return the other campus to a campus-scoped administrator", async () => {
    const result = await searchMembersDirectory(gkCampusActor(), { search: suffix });
    expect(result.members.map((member) => member.id)).toEqual([gkUserId]);
    expect(result.members.some((member) => member.id === bossoUserId)).toBe(false);
    expect(result.members.every((member) => !("email" in member))).toBe(true);
    expect(bossoCampusId).toBeTruthy();
  });

  it("filters and sorts server-side", async () => {
    const byLevel = await searchMembersDirectory(superActor(), { search: suffix, academicLevel: "300" });
    expect(byLevel.members.map((member) => member.id)).toEqual([bossoUserId]);
    const byDepartment = await searchMembersDirectory(superActor(), { search: suffix, department: "QA", sortBy: "name", sortDir: "desc" });
    expect(byDepartment.members).toHaveLength(2);
  });
});
