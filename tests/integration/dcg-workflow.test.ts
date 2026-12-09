import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey, RoleAssignmentLike } from "@/lib/rbac/permissions";
import {
  addDcgMember,
  createDcgMeeting,
  decideDcgMembership,
  getDcgCellForMember,
  requestDcgMembership,
} from "@/modules/dcg/dcg.service";
import { createAnnouncement, listAnnouncementsForMember, publishAnnouncement } from "@/modules/announcements/announcement.service";
import { checkInByToken, openSession } from "@/modules/attendance/attendance.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const email = (name: string) => `qa-dcg-${name}-${suffix}@example.com`;

function assignment(overrides: Partial<RoleAssignmentLike> & Pick<RoleAssignmentLike, "roleId" | "roleKey" | "scopeType" | "permissions">): RoleAssignmentLike {
  return {
    effectiveFrom: new Date(Date.now() - 60_000),
    effectiveUntil: null,
    campusId: null,
    unitId: null,
    familyId: null,
    dcgGroupId: null,
    genderScope: null,
    ...overrides,
  };
}

function superActor(campusId: string): Actor {
  return {
    id: "super_admin",
    status: "ACTIVE",
    isSuperAdmin: true,
    campusId,
    assignments: [
      assignment({
        roleId: "env-super-admin",
        roleKey: "SUPER_ADMIN",
        scopeType: "SYSTEM",
        permissions: [
          "system:manage",
          "announcements:manage",
          "programs:manage",
          "attendance:manage",
          "dcg:manage",
          "dcg:content.manage",
        ] as PermissionKey[],
      }),
    ],
  };
}

function facilitatorActor(userId: string, campusId: string, dcgGroupId: string): Actor {
  return {
    id: userId,
    status: "ACTIVE",
    campusId,
    gender: "MALE",
    assignments: [
      assignment({
        roleId: `qa-dcg-facilitator-${dcgGroupId}`,
        roleKey: "DCG_FACILITATOR",
        scopeType: "DCG",
        campusId,
        dcgGroupId,
        permissions: ["dcg:cell.manage", "dcg:membership.decide", "programs:manage", "attendance:manage"] as PermissionKey[],
      }),
    ],
  };
}

suite("DCG membership and facilitator workflow", () => {
  let gkId = "";
  let groupId = "";
  let otherGroupId = "";
  let femaleGroupId = "";
  let memberId = "";
  let otherMemberId = "";
  let memberActor: Actor;
  let facilitator: Actor;
  let otherFacilitator: Actor;

  beforeAll(async () => {
    const gk = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    gkId = gk.id;
    const [member, otherMember, facilitatorUser, otherFacilitatorUser] = await Promise.all([
      prisma.user.create({ data: { name: "QA DCG Member", email: email("member"), campusId: gk.id, gender: "MALE", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "QA DCG Other", email: email("other"), campusId: gk.id, gender: "MALE", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "QA DCG Facilitator", email: email("facilitator"), campusId: gk.id, gender: "MALE", status: "ACTIVE" } }),
      prisma.user.create({ data: { name: "QA DCG Other Facilitator", email: email("other-facilitator"), campusId: gk.id, gender: "MALE", status: "ACTIVE" } }),
    ]);
    memberId = member.id;
    otherMemberId = otherMember.id;

    const [group, otherGroup, femaleGroup] = await Promise.all([
      prisma.dcgGroup.create({ data: { campusId: gk.id, name: `QA DCG Flow ${suffix}` } }),
      prisma.dcgGroup.create({ data: { campusId: gk.id, name: `QA DCG Other ${suffix}` } }),
      prisma.dcgGroup.create({ data: { campusId: gk.id, name: `QA DCG Sisters ${suffix}`, genderComposition: "FEMALE_ONLY" } }),
    ]);
    groupId = group.id;
    otherGroupId = otherGroup.id;
    femaleGroupId = femaleGroup.id;

    await Promise.all([
      prisma.dcgFacilitatorAssignment.create({ data: { dcgGroupId: group.id, userId: facilitatorUser.id } }),
      prisma.dcgFacilitatorAssignment.create({ data: { dcgGroupId: otherGroup.id, userId: otherFacilitatorUser.id } }),
    ]);

    memberActor = { id: member.id, status: "ACTIVE", campusId: gk.id, gender: "MALE", assignments: [] };
    facilitator = facilitatorActor(facilitatorUser.id, gk.id, group.id);
    otherFacilitator = facilitatorActor(otherFacilitatorUser.id, gk.id, otherGroup.id);
  });

  afterAll(async () => {
    await prisma.announcement.deleteMany({ where: { title: { contains: `QA DCG Announcement ${suffix}` } } });
    await prisma.program.deleteMany({ where: { dcgGroupId: { in: [groupId, otherGroupId, femaleGroupId] } } });
    await prisma.dcgGroup.deleteMany({ where: { id: { in: [groupId, otherGroupId, femaleGroupId] } } });
    await prisma.user.deleteMany({ where: { email: { contains: suffix } } });
  });

  it("starts a request as pending and grants access only after facilitator approval", async () => {
    const requested = await requestDcgMembership({ actor: memberActor, groupId });
    expect(requested.ok).toBe(true);

    const pending = await prisma.dcgMembership.findUniqueOrThrow({
      where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: memberId } },
    });
    expect(pending.status).toBe("PENDING");
    await expect(getDcgCellForMember(memberActor, groupId)).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });

    const membership = await prisma.dcgMembership.findUniqueOrThrow({
      where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: memberId } },
    });
    const decided = await decideDcgMembership({ actor: facilitator, membershipId: membership.id, status: "ACTIVE" });
    expect(decided.ok).toBe(true);
    await expect(getDcgCellForMember(memberActor, groupId)).resolves.toMatchObject({ ok: true, member: true });
  });

  it("keeps a facilitator inside their own cell", async () => {
    const outsider = await requestDcgMembership({ actor: { ...memberActor, id: otherMemberId }, groupId });
    expect(outsider.ok).toBe(true);
    const membership = await prisma.dcgMembership.findUniqueOrThrow({
      where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: otherMemberId } },
    });
    await expect(decideDcgMembership({ actor: otherFacilitator, membershipId: membership.id, status: "ACTIVE" })).resolves.toEqual({
      ok: false,
      reason: "FORBIDDEN",
    });
  });

  it("allows only one active DCG cell per member", async () => {
    const secondRequest = await requestDcgMembership({ actor: memberActor, groupId: otherGroupId });
    expect(secondRequest).toMatchObject({ ok: false, reason: "ALREADY_IN_CELL", currentGroupId: groupId });

    const moved = await addDcgMember({ actor: superActor(gkId), groupId: otherGroupId, userId: memberId });
    expect(moved.ok).toBe(true);
    const oldMembership = await prisma.dcgMembership.findUniqueOrThrow({
      where: { dcgGroupId_userId: { dcgGroupId: groupId, userId: memberId } },
    });
    const newMembership = await prisma.dcgMembership.findUniqueOrThrow({
      where: { dcgGroupId_userId: { dcgGroupId: otherGroupId, userId: memberId } },
    });
    expect(oldMembership.status).toBe("REMOVED");
    expect(newMembership.status).toBe("ACTIVE");
    await addDcgMember({ actor: superActor(gkId), groupId, userId: memberId });
  });

  it("enforces gender composition on the server", async () => {
    await expect(requestDcgMembership({ actor: memberActor, groupId: femaleGroupId })).resolves.toEqual({
      ok: false,
      reason: "GENDER_MISMATCH",
    });
  });

  it("shows campus-wide DCG announcements to active DCG members only", async () => {
    const created = await createAnnouncement(superActor(gkId), {
      title: `QA DCG Announcement ${suffix}`,
      body: "DCG-wide update",
      audience: "DCG_ALL",
      campusId: gkId,
      publish: true,
    });
    expect(created.ok).toBe(true);
    if (created.ok) await publishAnnouncement(superActor(gkId), created.announcementId);

    const memberFeed = await listAnnouncementsForMember(memberId);
    expect(memberFeed.some((announcement) => announcement.title === `QA DCG Announcement ${suffix}`)).toBe(true);

    const otherFeed = await listAnnouncementsForMember(otherMemberId);
    expect(otherFeed.some((announcement) => announcement.title === `QA DCG Announcement ${suffix}`)).toBe(false);
  });

  it("keeps one static QR token and rejects duplicate check-ins", async () => {
    const meeting = await createDcgMeeting(facilitator, groupId, {
      title: `QA DCG Meeting ${suffix}`,
      startsAt: new Date(Date.now() + 60_000),
      endsAt: new Date(Date.now() + 3_600_000),
    });
    expect(meeting.ok).toBe(true);
    if (!meeting.ok) return;

    const session = await openSession({
      actor: facilitator,
      programId: meeting.programId,
      windowStart: new Date(Date.now() - 60_000),
      windowEnd: new Date(Date.now() + 3_600_000),
    });
    expect(session.ok).toBe(true);
    if (!session.ok) return;

    const tokenBefore = await prisma.attendanceQrToken.findUniqueOrThrow({ where: { sessionId: session.sessionId } });
    const first = await checkInByToken({ actor: memberActor, token: session.token });
    expect(first.ok).toBe(true);
    const duplicate = await checkInByToken({ actor: memberActor, token: session.token });
    expect(duplicate).toEqual({ ok: false, reason: "DUPLICATE_CHECKIN" });
    const tokenAfter = await prisma.attendanceQrToken.findUniqueOrThrow({ where: { sessionId: session.sessionId } });
    expect(tokenAfter.token).toBe(tokenBefore.token);
  });
});
