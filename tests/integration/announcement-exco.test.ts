import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import {
  appointFamilyAnnouncementExco,
  appointUnitAnnouncementExco,
  revokeAnnouncementExco,
} from "@/modules/membership/announcement-exco.service";
import { setMembershipStatus } from "@/modules/membership/membership.service";
import { deleteAnnouncement } from "@/modules/system/purge.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("announcement executive delegation", () => {
  let campusId = "";
  let unitId = "";
  let otherUnitId = "";
  let familyId = "";
  let familyIdentityId = "";
  let headUserId = "";
  let targetUserId = "";
  let unitMembershipId = "";
  let familyMembershipId = "";
  let unitAssignmentId = "";
  let familyAssignmentId = "";
  let ownAnnouncementId = "";
  let otherAnnouncementId = "";

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const otherUnit = await prisma.unit.findFirstOrThrow({ where: { campusId, isActive: true }, orderBy: { name: "asc" } });
    otherUnitId = otherUnit.id;
    const unit = await prisma.unit.create({
      data: { campusId, key: `QA_EXCO_${suffix}`, name: `QA Exco Unit ${suffix}`, headDesignation: "QA Cord" },
    });
    unitId = unit.id;
    const identity = await prisma.familyIdentity.create({ data: { name: `QA Exco Forum ${suffix}` } });
    familyIdentityId = identity.id;
    const family = await prisma.campusFamily.create({
      data: { campusId, familyIdentityId: identity.id, academicLevel: "100" },
    });
    familyId = family.id;

    const head = await prisma.user.create({
      data: { name: `Exco head ${suffix}`, email: `exco-head-${suffix}@example.com`, campusId, status: "ACTIVE" },
    });
    const target = await prisma.user.create({
      data: { name: `Exco target ${suffix}`, email: `exco-target-${suffix}@example.com`, campusId, status: "ACTIVE" },
    });
    headUserId = head.id;
    targetUserId = target.id;

    const unitMembership = await prisma.unitMembership.create({
      data: { unitId, userId: targetUserId, role: "MEMBER", status: "ACTIVE" },
    });
    unitMembershipId = unitMembership.id;
    await prisma.unitMembership.create({
      data: { unitId, userId: headUserId, role: "HEAD", status: "ACTIVE" },
    });
    const familyMembership = await prisma.familyMembership.create({
      data: { familyId, userId: targetUserId, role: "MEMBER", status: "ACTIVE" },
    });
    familyMembershipId = familyMembership.id;
    await prisma.familyMembership.create({
      data: { familyId, userId: headUserId, role: "HEAD", status: "ACTIVE" },
    });
  });

  afterAll(async () => {
    await prisma.announcement.deleteMany({ where: { id: { in: [ownAnnouncementId, otherAnnouncementId].filter(Boolean) } } });
    await prisma.roleAssignment.deleteMany({ where: { userId: { in: [headUserId, targetUserId] }, unitId: { in: [unitId, otherUnitId] } } });
    await prisma.roleAssignment.deleteMany({ where: { userId: { in: [headUserId, targetUserId] }, familyId } });
    await prisma.userTag.deleteMany({ where: { userId: { in: [headUserId, targetUserId] }, OR: [{ unitId: { in: [unitId, otherUnitId] } }, { familyId }] } });
    await prisma.unitMembership.deleteMany({ where: { id: unitMembershipId } });
    await prisma.unitMembership.deleteMany({ where: { unitId, userId: headUserId } });
    await prisma.familyMembership.deleteMany({ where: { id: familyMembershipId } });
    await prisma.familyMembership.deleteMany({ where: { familyId, userId: headUserId } });
    await prisma.notification.deleteMany({ where: { userId: { in: [headUserId, targetUserId] } } });
    await prisma.auditLog.deleteMany({ where: { reason: { contains: suffix } } });
    await prisma.user.deleteMany({ where: { id: { in: [headUserId, targetUserId] } } });
    if (unitId) await prisma.unit.deleteMany({ where: { id: unitId } });
    if (familyId) await prisma.campusFamily.deleteMany({ where: { id: familyId } });
    if (familyIdentityId) await prisma.familyIdentity.deleteMany({ where: { id: familyIdentityId } });
  });

  it("appoints a unit announcement executive, restricts deletion and revokes access", async () => {
    const head: Actor = {
      id: headUserId,
      status: "ACTIVE",
      campusId,
      assignments: [
        {
          roleId: "test-unit-head",
          roleKey: "UNIT_HEAD",
          scopeType: "UNIT",
          unitId,
          campusId,
          permissions: ["units:manage", "announcements:manage"],
        },
      ],
    };

    await expect(appointUnitAnnouncementExco(head, { unitId, userId: targetUserId, reason: `exco test ${suffix}` })).resolves.toEqual({ ok: true });

    const assignment = await prisma.roleAssignment.findFirstOrThrow({
      where: { userId: targetUserId, unitId, role: { key: "UNIT_ANNOUNCEMENTS_EXECUTIVE" } },
      include: { role: true },
    });
    unitAssignmentId = assignment.id;
    await expect(prisma.unitMembership.findUniqueOrThrow({ where: { id: unitMembershipId } })).resolves.toMatchObject({ role: "EXECUTIVE" });
    const tag = await prisma.userTag.findFirst({
      where: { userId: targetUserId, unitId, tag: { key: "UNIT_EXECUTIVE" }, effectiveUntil: null },
    });
    expect(tag).not.toBeNull();

    const target: Actor = {
      id: targetUserId,
      status: "ACTIVE",
      campusId,
      assignments: [
        {
          roleId: assignment.roleId,
          roleKey: "UNIT_ANNOUNCEMENTS_EXECUTIVE",
          scopeType: "UNIT",
          unitId,
          campusId,
          permissions: ["announcements:manage"],
        },
      ],
    };

    const own = await prisma.announcement.create({
      data: {
        title: `Unit exco announcement ${suffix}`,
        body: "<p>Unit announcement.</p>",
        audience: "UNIT",
        campusId,
        unitId,
        status: "DRAFT",
      },
    });
    ownAnnouncementId = own.id;
    const other = await prisma.announcement.create({
      data: {
        title: `Other unit announcement ${suffix}`,
        body: "<p>Another unit.</p>",
        audience: "UNIT",
        campusId,
        unitId: otherUnitId,
        status: "DRAFT",
      },
    });
    otherAnnouncementId = other.id;

    await expect(deleteAnnouncement(target, own.id, `exco test ${suffix}`)).resolves.toMatchObject({ ok: true });
    await expect(prisma.announcement.findUnique({ where: { id: own.id } })).resolves.toBeNull();
    await expect(deleteAnnouncement(target, other.id, `exco test ${suffix}`)).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });

    await expect(revokeAnnouncementExco(head, { assignmentId: unitAssignmentId, reason: `exco test ${suffix}` })).resolves.toEqual({ ok: true });
    const revoked = await prisma.roleAssignment.findUniqueOrThrow({ where: { id: unitAssignmentId } });
    expect(revoked.effectiveUntil).not.toBeNull();
    await expect(prisma.unitMembership.findUniqueOrThrow({ where: { id: unitMembershipId } })).resolves.toMatchObject({ role: "MEMBER" });
    const endedTag = await prisma.userTag.findFirst({ where: { userId: targetUserId, unitId, tag: { key: "UNIT_EXECUTIVE" } } });
    expect(endedTag?.effectiveUntil).not.toBeNull();
  });

  it("removes announcement access when the Unit Head removes the member", async () => {
    const head: Actor = {
      id: headUserId,
      status: "ACTIVE",
      campusId,
      assignments: [
        {
          roleId: "test-unit-head",
          roleKey: "UNIT_HEAD",
          scopeType: "UNIT",
          unitId,
          campusId,
          permissions: ["units:manage", "announcements:manage"],
        },
      ],
    };
    await expect(appointUnitAnnouncementExco(head, { unitId, userId: targetUserId, reason: `exco test ${suffix}` })).resolves.toEqual({ ok: true });
    const active = await prisma.roleAssignment.findFirstOrThrow({
      where: { userId: targetUserId, unitId, role: { key: "UNIT_ANNOUNCEMENTS_EXECUTIVE" }, effectiveUntil: null },
    });

    await expect(
      setMembershipStatus({
        actor: head,
        kind: "unit",
        membershipId: unitMembershipId,
        status: "REMOVED",
        reason: `exco test ${suffix}`,
      }),
    ).resolves.toEqual({ ok: true });

    await expect(prisma.unitMembership.findUniqueOrThrow({ where: { id: unitMembershipId } })).resolves.toMatchObject({ status: "REMOVED" });
    const ended = await prisma.roleAssignment.findUniqueOrThrow({ where: { id: active.id } });
    expect(ended.effectiveUntil).not.toBeNull();
    const tag = await prisma.userTag.findFirst({ where: { userId: targetUserId, unitId, tag: { key: "UNIT_EXECUTIVE" } } });
    expect(tag?.effectiveUntil).not.toBeNull();
  });

  it("appoints and revokes a family announcement executive", async () => {
    const head: Actor = {
      id: headUserId,
      status: "ACTIVE",
      campusId,
      assignments: [
        {
          roleId: "test-family-head",
          roleKey: "FAMILY_HEAD",
          scopeType: "FAMILY",
          familyId,
          campusId,
          permissions: ["families:manage", "announcements:manage"],
        },
      ],
    };

    await expect(appointFamilyAnnouncementExco(head, { familyId, userId: targetUserId, reason: `exco test ${suffix}` })).resolves.toEqual({ ok: true });
    const assignment = await prisma.roleAssignment.findFirstOrThrow({
      where: { userId: targetUserId, familyId, role: { key: "FAMILY_ANNOUNCEMENTS_EXECUTIVE" } },
    });
    familyAssignmentId = assignment.id;
    await expect(prisma.familyMembership.findUniqueOrThrow({ where: { id: familyMembershipId } })).resolves.toMatchObject({ role: "EXECUTIVE" });
    const tag = await prisma.userTag.findFirst({
      where: { userId: targetUserId, familyId, tag: { key: "FAMILY_EXECUTIVE" }, effectiveUntil: null },
    });
    expect(tag).not.toBeNull();

    await expect(revokeAnnouncementExco(head, { assignmentId: familyAssignmentId, reason: `exco test ${suffix}` })).resolves.toEqual({ ok: true });
    await expect(prisma.familyMembership.findUniqueOrThrow({ where: { id: familyMembershipId } })).resolves.toMatchObject({ role: "MEMBER" });
  });
});
