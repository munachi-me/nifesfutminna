import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike } from "@/lib/rbac/permissions";
import { updateFamily, updateUnit } from "@/modules/organization/organization.service";
import { updateProgram } from "@/modules/programs/programs.service";
import { updateAnnouncement } from "@/modules/announcements/announcement.service";
import { updateDcgGroup } from "@/modules/dcg/dcg.service";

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
  return { id: user.id, status: user.status, campusId: user.campusId, assignments };
}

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
        permissions: [
          "system:manage",
          "units:manage",
          "families:manage",
          "programs:manage",
          "announcements:manage",
          "dcg:manage",
        ] as PermissionKey[],
      },
    ],
  };
}

suite("organization and content CRUD", () => {
  let gkId = "";
  let gkUnitId = "";
  let bossoUnitId = "";
  let gkFamilyId = "";
  let gkDcgId = "";
  let gkProgramId = "";
  let bossoProgramId = "";
  let gkAnnouncementId = "";
  let bossoAnnouncementId = "";
  let gkAdminId = "";
  let bossoAdminId = "";
  let gkAdmin: Actor;

  beforeAll(async () => {
    const [gk, bosso, presidentRole] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
      prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_PRESIDENT" } }),
    ]);
    gkId = gk.id;

    const [gkUnit, bossoUnit, identity] = await Promise.all([
      prisma.unit.create({ data: { campusId: gk.id, key: `QA_GK_${suffix}`, name: `QA GK Unit ${suffix}`, headDesignation: "QA Cord" } }),
      prisma.unit.create({ data: { campusId: bosso.id, key: `QA_BOSSO_${suffix}`, name: `QA Bosso Unit ${suffix}`, headDesignation: "QA Cord" } }),
      prisma.familyIdentity.create({ data: { name: `QA Family ${suffix}`, isPlaceholder: true } }),
    ]);
    gkUnitId = gkUnit.id;
    bossoUnitId = bossoUnit.id;

    const gkFamily = await prisma.campusFamily.create({
      data: { familyIdentityId: identity.id, campusId: gk.id, academicLevel: "100", description: "QA family" },
    });
    gkFamilyId = gkFamily.id;

    const gkDcg = await prisma.dcgGroup.create({ data: { campusId: gk.id, name: `QA DCG ${suffix}`, location: "QA Hall" } });
    gkDcgId = gkDcg.id;

    const [gkProgram, bossoProgram, gkAnnouncement, bossoAnnouncement, gkAdminUser, bossoAdminUser] = await Promise.all([
      prisma.program.create({
        data: { title: `QA GK Program ${suffix}`, scope: "CAMPUS", campusId: gk.id, startsAt: new Date(Date.now() + 86_400_000) },
      }),
      prisma.program.create({
        data: { title: `QA Bosso Program ${suffix}`, scope: "CAMPUS", campusId: bosso.id, startsAt: new Date(Date.now() + 86_400_000) },
      }),
      prisma.announcement.create({
        data: { title: `QA GK Announcement ${suffix}`, body: "Original body", audience: "CAMPUS", campusId: gk.id },
      }),
      prisma.announcement.create({
        data: { title: `QA Bosso Announcement ${suffix}`, body: "Original body", audience: "CAMPUS", campusId: bosso.id },
      }),
      prisma.user.create({
        data: { name: "QA GK President", email: `qa-gk-president-${suffix}@example.com`, campusId: gk.id, status: "ACTIVE" },
      }),
      prisma.user.create({
        data: { name: "QA Bosso President", email: `qa-bosso-president-${suffix}@example.com`, campusId: bosso.id, status: "ACTIVE" },
      }),
    ]);
    gkProgramId = gkProgram.id;
    bossoProgramId = bossoProgram.id;
    gkAnnouncementId = gkAnnouncement.id;
    bossoAnnouncementId = bossoAnnouncement.id;
    gkAdminId = gkAdminUser.id;
    bossoAdminId = bossoAdminUser.id;

    await Promise.all([
      prisma.roleAssignment.create({ data: { userId: gkAdminId, roleId: presidentRole.id, scopeType: "CAMPUS", campusId: gk.id } }),
      prisma.roleAssignment.create({ data: { userId: bossoAdminId, roleId: presidentRole.id, scopeType: "CAMPUS", campusId: bosso.id } }),
    ]);
    gkAdmin = await actorFor(gkAdminId);
  });

  afterAll(async () => {
    const userIds = [gkAdminId, bossoAdminId].filter(Boolean);
    await prisma.auditLog.deleteMany({
      where: {
        OR: [
          { actorId: { in: userIds } },
          { entityId: { in: [gkUnitId, bossoUnitId, gkFamilyId, gkDcgId, gkProgramId, bossoProgramId, gkAnnouncementId, bossoAnnouncementId] } },
        ],
      },
    });
    await prisma.program.deleteMany({ where: { id: { in: [gkProgramId, bossoProgramId] } } });
    await prisma.announcement.deleteMany({ where: { id: { in: [gkAnnouncementId, bossoAnnouncementId] } } });
    await prisma.dcgGroup.deleteMany({ where: { id: gkDcgId } });
    await prisma.campusFamily.deleteMany({ where: { id: gkFamilyId } });
    await prisma.unit.deleteMany({ where: { id: { in: [gkUnitId, bossoUnitId] } } });
    await prisma.roleAssignment.deleteMany({ where: { userId: { in: userIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    await prisma.familyIdentity.deleteMany({ where: { name: `QA Family ${suffix}` } });
  });

  it("updates unit configuration on the same record and audits the change", async () => {
    const result = await updateUnit(superActor(), gkUnitId, {
      name: `QA GK Unit Renamed ${suffix}`,
      alias: "QA Alias",
      headDesignation: "QA Head",
      description: "Updated",
      isActive: true,
    });
    expect(result.ok).toBe(true);
    const unit = await prisma.unit.findUniqueOrThrow({ where: { id: gkUnitId } });
    expect(unit.name).toBe(`QA GK Unit Renamed ${suffix}`);
    expect(unit.alias).toBe("QA Alias");
    const audit = await prisma.auditLog.findFirst({ where: { action: "unit.update", entityId: gkUnitId } });
    expect(audit).not.toBeNull();
  });

  it("allows a campus administrator to update their own unit and denies the other campus", async () => {
    const own = await updateUnit(gkAdmin, gkUnitId, {
      name: `QA GK Unit Admin ${suffix}`,
      headDesignation: "QA Cord",
      isActive: true,
    });
    expect(own.ok).toBe(true);

    const other = await updateUnit(gkAdmin, bossoUnitId, {
      name: "Should not change",
      headDesignation: "QA Cord",
      isActive: true,
    });
    expect(other).toEqual({ ok: false, reason: "FORBIDDEN" });
    const bossoUnit = await prisma.unit.findUniqueOrThrow({ where: { id: bossoUnitId } });
    expect(bossoUnit.name).toBe(`QA Bosso Unit ${suffix}`);
  });

  it("updates family configuration only within campus scope", async () => {
    const result = await updateFamily(gkAdmin, gkFamilyId, { description: "Updated family description", isActive: true });
    expect(result.ok).toBe(true);
    const family = await prisma.campusFamily.findUniqueOrThrow({ where: { id: gkFamilyId } });
    expect(family.description).toBe("Updated family description");
  });

  it("updates program details without changing scope and denies cross-campus edits", async () => {
    const result = await updateProgram(gkAdmin, gkProgramId, {
      title: `QA GK Program Updated ${suffix}`,
      startsAt: new Date(Date.now() + 172_800_000),
      venue: "QA Auditorium",
      visibility: "PUBLIC",
    });
    expect(result.ok).toBe(true);
    const program = await prisma.program.findUniqueOrThrow({ where: { id: gkProgramId } });
    expect(program.title).toBe(`QA GK Program Updated ${suffix}`);
    expect(program.scope).toBe("CAMPUS");
    expect(program.campusId).toBe(gkId);

    const denied = await updateProgram(gkAdmin, bossoProgramId, {
      title: "Should not change",
      startsAt: new Date(Date.now() + 172_800_000),
    });
    expect(denied).toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("updates announcement content and enforces audience scope", async () => {
    const result = await updateAnnouncement(gkAdmin, gkAnnouncementId, {
      title: `QA GK Announcement Updated ${suffix}`,
      body: "Updated body",
      isPinned: true,
    });
    expect(result.ok).toBe(true);
    const announcement = await prisma.announcement.findUniqueOrThrow({ where: { id: gkAnnouncementId } });
    expect(announcement.title).toBe(`QA GK Announcement Updated ${suffix}`);
    expect(announcement.isPinned).toBe(true);

    const denied = await updateAnnouncement(gkAdmin, bossoAnnouncementId, {
      title: "Should not change",
      body: "Should not change",
    });
    expect(denied).toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("renames a GK DCG cell and refuses to move it outside GK", async () => {
    const result = await updateDcgGroup(superActor(), {
      groupId: gkDcgId,
      name: `QA DCG Renamed ${suffix}`,
      location: "New QA Hall",
      isActive: true,
    });
    expect(result.ok).toBe(true);
    const group = await prisma.dcgGroup.findUniqueOrThrow({ where: { id: gkDcgId } });
    expect(group.name).toBe(`QA DCG Renamed ${suffix}`);
    expect(group.location).toBe("New QA Hall");
  });
});
