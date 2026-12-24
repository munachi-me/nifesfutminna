import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import type { CampusKey } from "@/lib/db/campus-constants";
import { decideApplicationsBulk } from "@/modules/membership/bulk-application.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("bulk application decisions", () => {
  let gkId = "";
  let bossoId = "";
  let gkUnitId = "";
  let bossoUnitId = "";
  let gkFamilyId = "";
  let unitHead: Actor;
  let campusAdmin: Actor;
  const userIds: string[] = [];

  async function makeUser(campusId: string, level = "200"): Promise<string> {
    const user = await prisma.user.create({
      data: {
        name: `QA Bulk ${suffix} ${userIds.length}`,
        email: `qa-bulk-${suffix}-${userIds.length}@example.com`,
        campusId,
        academicLevel: level,
        gender: userIds.length % 2 === 0 ? "MALE" : "FEMALE",
        status: "ACTIVE",
      },
    });
    userIds.push(user.id);
    return user.id;
  }

  beforeAll(async () => {
    const [gk, bosso] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkId = gk.id;
    bossoId = bosso.id;
    const [gkUnit, bossoUnit, gkFamily] = await Promise.all([
      prisma.unit.findFirstOrThrow({ where: { campusId: gk.id, isActive: true }, orderBy: { name: "asc" } }),
      prisma.unit.findFirstOrThrow({ where: { campusId: bosso.id, isActive: true }, orderBy: { name: "asc" } }),
      prisma.campusFamily.findFirstOrThrow({ where: { campusId: gk.id, academicLevel: "200", isActive: true } }),
    ]);
    gkUnitId = gkUnit.id;
    bossoUnitId = bossoUnit.id;
    gkFamilyId = gkFamily.id;

    const reviewer = await makeUser(gk.id, "400");
    unitHead = {
      id: reviewer,
      status: "ACTIVE",
      campusId: gk.id,
      campusKey: "GK",
      assignments: [{
        roleId: "qa-bulk-unit-head",
        roleKey: "UNIT_HEAD",
        scopeType: "UNIT",
        campusId: gk.id,
        unitId: gkUnitId,
        familyId: null,
        dcgGroupId: null,
        genderScope: null,
        effectiveFrom: new Date(0),
        effectiveUntil: null,
        permissions: ["units:membership.decide"] as PermissionKey[],
      }],
      tags: [],
    };
    campusAdmin = {
      id: reviewer,
      status: "ACTIVE",
      campusId: gk.id,
      campusKey: "GK",
      assignments: [{
        roleId: "qa-bulk-campus-admin",
        roleKey: "CAMPUS_PRESIDENT",
        scopeType: "CAMPUS",
        campusId: gk.id,
        unitId: null,
        familyId: null,
        dcgGroupId: null,
        genderScope: null,
        effectiveFrom: new Date(0),
        effectiveUntil: null,
        permissions: ["units:membership.decide", "families:membership.decide"] as PermissionKey[],
      }],
      tags: [],
    };
  });

  afterAll(async () => {
    if (userIds.length) {
      await prisma.unitMembershipApplication.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.familyMembershipApplication.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.unitMembership.deleteMany({ where: { userId: { in: userIds } } });
      await prisma.familyMembership.deleteMany({ where: { userId: { in: userIds } } });
      const applications = await prisma.auditLog.findMany({
        where: {
          OR: [
            { entityType: "UnitMembershipApplication", entityId: { not: "" } },
            { entityType: "FamilyMembershipApplication", entityId: { not: "" } },
          ],
          reason: { contains: suffix },
        },
        select: { id: true },
      });
      if (applications.length) await prisma.auditLog.deleteMany({ where: { id: { in: applications.map((row) => row.id) } } });
      await prisma.emailDeliveryRecord.deleteMany({ where: { relatedUserId: { in: userIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    }
  });

  it("approves every pending unit application while keeping campus-qualified ids", async () => {
    const first = await makeUser(gkId);
    const second = await makeUser(gkId);
    const [one, two] = await Promise.all([
      prisma.unitMembershipApplication.create({ data: { unitId: gkUnitId, userId: first } }),
      prisma.unitMembershipApplication.create({ data: { unitId: gkUnitId, userId: second } }),
    ]);

    const result = await decideApplicationsBulk({
      actor: unitHead,
      kind: "unit",
      decision: "APPROVED",
      reason: `${suffix}-unit`,
      records: new Map<CampusKey, string[]>([["GK", [one.id, two.id]]]),
    });

    expect(result).toMatchObject({ ok: true, succeededCount: 2, failedCount: 0 });
    if (!result.ok) return;
    expect(new Set(result.succeeded)).toEqual(new Set([`GK:${one.id}`, `GK:${two.id}`]));
    const applications = await prisma.unitMembershipApplication.findMany({ where: { id: { in: [one.id, two.id] } } });
    expect(applications.every((application) => application.status === "APPROVED")).toBe(true);
    const memberships = await prisma.unitMembership.findMany({ where: { userId: { in: [first, second] }, unitId: gkUnitId } });
    expect(memberships).toHaveLength(2);
    expect(memberships.every((membership) => membership.status === "ACTIVE")).toBe(true);
  });

  it("continues after an already-decided record and leaves that id unsuccessful", async () => {
    const pendingUser = await makeUser(gkId);
    const decidedUser = await makeUser(gkId);
    const pending = await prisma.unitMembershipApplication.create({ data: { unitId: gkUnitId, userId: pendingUser } });
    const decided = await prisma.unitMembershipApplication.create({
      data: { unitId: gkUnitId, userId: decidedUser, status: "APPROVED", decisionReason: "Earlier decision" },
    });

    const result = await decideApplicationsBulk({
      actor: unitHead,
      kind: "unit",
      decision: "APPROVED",
      reason: `${suffix}-partial`,
      records: new Map<CampusKey, string[]>([["GK", [decided.id, pending.id]]]),
    });

    expect(result).toMatchObject({ ok: true, succeededCount: 1, failedCount: 1 });
    if (!result.ok) return;
    expect(result.succeeded).toEqual([`GK:${pending.id}`]);
    expect(result.failed).toEqual([{ id: `GK:${decided.id}`, reason: "INVALID_TRANSITION" }]);
    expect((await prisma.unitMembershipApplication.findUniqueOrThrow({ where: { id: pending.id } })).status).toBe("APPROVED");
  });

  it("keeps campus scope on each selection instead of trusting one actor campus", async () => {
    const gkUser = await makeUser(gkId);
    const bossoUser = await makeUser(bossoId);
    const [gkApplication, bossoApplication] = await Promise.all([
      prisma.unitMembershipApplication.create({ data: { unitId: gkUnitId, userId: gkUser } }),
      prisma.unitMembershipApplication.create({ data: { unitId: bossoUnitId, userId: bossoUser } }),
    ]);

    const result = await decideApplicationsBulk({
      actor: campusAdmin,
      kind: "unit",
      decision: "APPROVED",
      reason: `${suffix}-campus`,
      records: new Map<CampusKey, string[]>([
        ["GK", [gkApplication.id]],
        ["BOSSO", [bossoApplication.id]],
      ]),
    });

    expect(result).toMatchObject({ ok: true, succeededCount: 1, failedCount: 1 });
    if (!result.ok) return;
    expect(result.succeeded).toEqual([`GK:${gkApplication.id}`]);
    expect(result.failed).toEqual([{ id: `BOSSO:${bossoApplication.id}`, reason: "FORBIDDEN" }]);
    expect((await prisma.unitMembershipApplication.findUniqueOrThrow({ where: { id: gkApplication.id } })).status).toBe("APPROVED");
    expect((await prisma.unitMembershipApplication.findUniqueOrThrow({ where: { id: bossoApplication.id } })).status).toBe("PENDING");
  });

  it("approves family applications in bulk and rejects an empty selection without writing", async () => {
    const first = await makeUser(gkId);
    const second = await makeUser(gkId);
    const [one, two] = await Promise.all([
      prisma.familyMembershipApplication.create({ data: { familyId: gkFamilyId, userId: first } }),
      prisma.familyMembershipApplication.create({ data: { familyId: gkFamilyId, userId: second } }),
    ]);

    const result = await decideApplicationsBulk({
      actor: campusAdmin,
      kind: "family",
      decision: "APPROVED",
      reason: `${suffix}-family`,
      records: new Map<CampusKey, string[]>([["GK", [one.id, two.id]]]),
    });

    expect(result).toMatchObject({ ok: true, succeededCount: 2, failedCount: 0 });
    const memberships = await prisma.familyMembership.findMany({ where: { userId: { in: [first, second] }, familyId: gkFamilyId } });
    expect(memberships.every((membership) => membership.status === "ACTIVE")).toBe(true);

    const empty = await decideApplicationsBulk({
      actor: campusAdmin,
      kind: "family",
      decision: "APPROVED",
      reason: `${suffix}-empty`,
      records: new Map(),
    });
    expect(empty).toEqual({ ok: false, reason: "EMPTY_SELECTION" });
  });
});
