import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {prisma} from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import { getAdminBirthdayView, getMemberBirthdayView } from "@/modules/birthdays/birthday.service";
import { sendBirthdayNotificationsForCampus } from "@/modules/birthdays/birthday-notifications.service";
import { updateOwnProfile } from "@/modules/members/member.service";
import { birthdaySelfDedupeKey, todayInLagos } from "@/modules/birthdays/birthday.rules";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const now = new Date();
const today = todayInLagos(now);

function actor(
  id: string,
  campusId: string,
  assignments: Actor["assignments"],
  campusKey: "GK" | "BOSSO" = "GK",
): Actor {
  return { id, status: "ACTIVE", campusId, campusKey, assignments };
}

suite("birthday visibility, campus isolation and notifications", () => {
  const createdUserIds: string[] = [];
  let gkCampusId = "";
  let bossoCampusId = "";
  let unitOneId = "";
  let unitTwoId = "";
  let visibleCelebrantId = "";
  let hiddenCelebrantId = "";
  let sharingId = "";
  let bossoCelebrantId = "";
  let otherUnitId = "";
  let campusAdminId = "";
  let nonCelebrantId = "";
  let unitHeadActor: Actor;
  let brothersCordActor: Actor;
  let campusAdminActor: Actor;
  let memberActor: Actor;
  let hiddenActor: Actor;

  async function createUser(input: {
    name: string;
    email: string;
    campusId: string;
    gender: "MALE" | "FEMALE";
    day: number;
    month: number;
    visible?: boolean;
  }) {
    const user = await prisma.user.create({
      data: {
        name: input.name,
        email: input.email,
        campusId: input.campusId,
        gender: input.gender,
        status: "ACTIVE",
        emailVerified: true,
        birthdayDay: input.day,
        birthdayMonth: input.month,
        birthdayVisible: input.visible ?? true,
      },
    });
    createdUserIds.push(user.id);
    return user;
  }

  beforeAll(async () => {
    const [gk, bosso] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkCampusId = gk.id;
    bossoCampusId = bosso.id;

    const [unitOne, unitTwo] = await Promise.all([
      prisma.unit.create({ data: { campusId: gkCampusId, key: `QA_BDAY_ONE_${suffix}`, name: `QA Birthday Unit One ${suffix}`, headDesignation: "QA Cord" } }),
      prisma.unit.create({ data: { campusId: gkCampusId, key: `QA_BDAY_TWO_${suffix}`, name: `QA Birthday Unit Two ${suffix}`, headDesignation: "QA Cord" } }),
    ]);
    unitOneId = unitOne.id;
    unitTwoId = unitTwo.id;

    const visible = await createUser({
      name: `QA Visible Celebrant ${suffix}`,
      email: `qa-bday-visible-${suffix}@example.com`,
      campusId: gkCampusId,
      gender: "MALE",
      day: today.day,
      month: today.month,
    });
    visibleCelebrantId = visible.id;
    const hidden = await createUser({
      name: `QA Hidden Celebrant ${suffix}`,
      email: `qa-bday-hidden-${suffix}@example.com`,
      campusId: gkCampusId,
      gender: "FEMALE",
      day: today.day,
      month: today.month,
      visible: false,
    });
    hiddenCelebrantId = hidden.id;
    const sharing = await createUser({
      name: `QA Sharing Birthday ${suffix}`,
      email: `qa-bday-sharing-${suffix}@example.com`,
      campusId: gkCampusId,
      gender: "MALE",
      day: today.day,
      month: today.month,
    });
    sharingId = sharing.id;
    const otherUnit = await createUser({
      name: `QA Other Unit Birthday ${suffix}`,
      email: `qa-bday-other-unit-${suffix}@example.com`,
      campusId: gkCampusId,
      gender: "MALE",
      day: today.day,
      month: today.month,
    });
    otherUnitId = otherUnit.id;
    const admin = await createUser({
      name: `QA Birthday Admin ${suffix}`,
      email: `qa-bday-admin-${suffix}@example.com`,
      campusId: gkCampusId,
      gender: "MALE",
      day: today.day,
      month: today.month,
    });
    campusAdminId = admin.id;
    const nonCelebrant = await createUser({
      name: `QA Community Recipient ${suffix}`,
      email: `qa-bday-recipient-${suffix}@example.com`,
      campusId: gkCampusId,
      gender: "FEMALE",
      day: 1,
      month: today.month === 1 ? 2 : 1,
    });
    nonCelebrantId = nonCelebrant.id;

    const bossoCelebrant = await createUser({
      name: `QA Bosso Celebrant ${suffix}`,
      email: `qa-bday-bosso-${suffix}@example.com`,
      campusId: bossoCampusId,
      gender: "MALE",
      day: today.day,
      month: today.month,
    });
    bossoCelebrantId = bossoCelebrant.id;

    await Promise.all([
      prisma.unitMembership.create({ data: { unitId: unitOneId, userId: visibleCelebrantId, status: "ACTIVE" } }),
      prisma.unitMembership.create({ data: { unitId: unitOneId, userId: hiddenCelebrantId, status: "ACTIVE" } }),
      prisma.unitMembership.create({ data: { unitId: unitTwoId, userId: sharingId, status: "ACTIVE" } }),
      prisma.unitMembership.create({ data: { unitId: unitTwoId, userId: otherUnitId, status: "ACTIVE" } }),
    ]);

    const [presidentRole, unitHeadRole, brothersRole] = await Promise.all([
      prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_PRESIDENT" } }),
      prisma.role.findUniqueOrThrow({ where: { key: "UNIT_HEAD" } }),
      prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_BROTHERS_CORD" } }),
    ]);

    await prisma.roleAssignment.create({
      data: {
        userId: campusAdminId,
        roleId: presidentRole.id,
        scopeType: "CAMPUS",
        campusId: gkCampusId,
        effectiveFrom: new Date(0),
      },
    });

    campusAdminActor = actor(campusAdminId, gkCampusId, [{
      roleId: presidentRole.id,
      roleKey: "CAMPUS_PRESIDENT",
      scopeType: "CAMPUS",
      campusId: gkCampusId,
      permissions: ["members:read"] as PermissionKey[],
    }]);
    unitHeadActor = actor(visibleCelebrantId, gkCampusId, [{
      roleId: unitHeadRole.id,
      roleKey: "UNIT_HEAD",
      scopeType: "UNIT",
      unitId: unitOneId,
      permissions: ["members:read"] as PermissionKey[],
    }]);
    brothersCordActor = actor(campusAdminId, gkCampusId, [{
      roleId: brothersRole.id,
      roleKey: "CAMPUS_BROTHERS_CORD",
      scopeType: "CAMPUS",
      campusId: gkCampusId,
      permissions: ["members:read.brothers"] as PermissionKey[],
    }]);
    memberActor = actor(visibleCelebrantId, gkCampusId, []);
    hiddenActor = actor(hiddenCelebrantId, gkCampusId, []);

    expect(bossoCelebrant.id).toBeTruthy();
  });

  afterAll(async () => {
    if (!gkCampusId) return;
    await prisma.notification.deleteMany({ where: { dedupeKey: { startsWith: "birthday:" } } });
    await prisma.notification.deleteMany({ where: { dedupeKey: { startsWith: "birthday:" } } });
    await prisma.emailDeliveryRecord.deleteMany({ where: { relatedUserId: { in: createdUserIds } } });
    await prisma.roleAssignment.deleteMany({ where: { userId: { in: createdUserIds } } });
    await prisma.unitMembership.deleteMany({ where: { unitId: { in: [unitOneId, unitTwoId] } } });
    await prisma.unit.deleteMany({ where: { id: { in: [unitOneId, unitTwoId] } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
  });

  it("keeps member birthday lists inside the member's campus", async () => {
    const view = await getMemberBirthdayView(memberActor, now);
    expect(view.today.map((member) => member.id)).toContain(visibleCelebrantId);
    expect(view.today.map((member) => member.id)).not.toContain(hiddenCelebrantId);
    expect(view.today.every((member) => member.campusKey === "GK")).toBe(true);
    expect(view.sharing.map((member) => member.id)).toContain(sharingId);
    expect(view.month.every((member) => member.campusKey === "GK")).toBe(true);
  });

  it("still greets a member who hid their birthday from other members", async () => {
    const view = await getMemberBirthdayView(hiddenActor, now);
    expect(view.ownIsToday).toBe(true);
    expect(view.ownBirthday).toEqual({ day: today.day, month: today.month });
    expect(view.today.map((member) => member.id)).not.toContain(hiddenCelebrantId);
  });

  it("honors campus, unit and gender scope for administrators", async () => {
    const campusView = await getAdminBirthdayView(campusAdminActor, now);
    expect(campusView.today.map((member) => member.id)).toContain(visibleCelebrantId);
    expect(campusView.today.map((member) => member.id)).not.toContain(hiddenCelebrantId);
    expect(campusView.today.every((member) => member.campusKey === "GK")).toBe(true);
    // Personal birthday sharing belongs to the member portal, not admin tools.
    expect(campusView.sharing).toEqual([]);
    expect(campusView.month.every((member) => member.campusKey === "GK")).toBe(true);

    const crossCampusActor = actor(campusAdminId, bossoCampusId, [{
      roleId: campusAdminActor.assignments[0]!.roleId,
      roleKey: "CAMPUS_PRESIDENT",
      scopeType: "CAMPUS",
      campusId: gkCampusId,
      permissions: ["members:read"] as PermissionKey[],
    }], "BOSSO");
    const crossCampusView = await getAdminBirthdayView(crossCampusActor, now);
    expect(crossCampusView.today.map((member) => member.id)).toContain(visibleCelebrantId);
    expect(crossCampusView.today.map((member) => member.id)).not.toContain(bossoCelebrantId);
    expect(crossCampusView.scopeLabel).toContain("Gidan Kwano");

    const unitView = await getAdminBirthdayView(unitHeadActor, now);
    expect(unitView.today.map((member) => member.id)).toContain(visibleCelebrantId);
    expect(unitView.today.map((member) => member.id)).not.toContain(sharingId);
    expect(unitView.today.map((member) => member.id)).not.toContain(hiddenCelebrantId);

    const brothersView = await getAdminBirthdayView(brothersCordActor, now);
    expect(brothersView.today.map((member) => member.id)).toContain(visibleCelebrantId);
    expect(brothersView.today.map((member) => member.id)).not.toContain(hiddenCelebrantId);
    expect(brothersView.today.every((member) => member.id !== hiddenCelebrantId)).toBe(true);
  });

  it("captures and validates birthday changes through the profile service", async () => {
    const recipientActor = actor(nonCelebrantId, gkCampusId, []);
    const saved = await updateOwnProfile(recipientActor, {
      birthdayDay: 29,
      birthdayMonth: 2,
      birthdayVisible: false,
    });
    expect(saved.ok).toBe(true);
    const row = await prisma.user.findUniqueOrThrow({ where: { id: nonCelebrantId } });
    expect(row.birthdayDay).toBe(29);
    expect(row.birthdayMonth).toBe(2);
    expect(row.birthdayVisible).toBe(false);

    const invalid = await updateOwnProfile(recipientActor, { birthdayDay: 31, birthdayMonth: 4 });
    expect(invalid).toEqual({ ok: false, reason: "INVALID_BIRTHDAY" });
  });

  it("sends self, community and scoped admin notifications once per day", async () => {
    const first = await sendBirthdayNotificationsForCampus("GK", now);
    expect(first.self).toBeGreaterThanOrEqual(1);
    expect(first.community).toBeGreaterThanOrEqual(1);
    expect(first.admin).toBeGreaterThanOrEqual(1);

    const self = await prisma.notification.findUnique({
      where: { dedupeKey: birthdaySelfDedupeKey(visibleCelebrantId, today) },
    });
    expect(self?.category).toBe("BIRTHDAY");
    expect(self?.recipientContext).toBe("MEMBER");

    const recipient = await prisma.notification.findFirst({
      where: { userId: nonCelebrantId, category: "BIRTHDAY", recipientContext: "MEMBER" },
      orderBy: { createdAt: "desc" },
    });
    expect(recipient?.body).toContain("QA Visible Celebrant");
    expect(recipient?.body).not.toContain("QA Hidden Celebrant");

    const adminNotification = await prisma.notification.findFirst({
      where: { userId: campusAdminId, category: "BIRTHDAY", recipientContext: "ADMIN" },
      orderBy: { createdAt: "desc" },
    });
    expect(adminNotification?.scopeCampusId).toBe(gkCampusId);
    expect(adminNotification?.body).toContain("QA Visible Celebrant");

    const before = await prisma.notification.count({
      where: { dedupeKey: { in: [birthdaySelfDedupeKey(visibleCelebrantId, today)] } },
    });
    await sendBirthdayNotificationsForCampus("GK", now);
    const after = await prisma.notification.count({
      where: { dedupeKey: { in: [birthdaySelfDedupeKey(visibleCelebrantId, today)] } },
    });
    expect(after).toBe(before);
    expect(after).toBe(1);
  });
});
