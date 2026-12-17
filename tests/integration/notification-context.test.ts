import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {prisma} from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import {
  getNotificationInbox,
  markAllNotificationsRead,
  markNotificationRead,
} from "@/modules/notifications/services/notification-inbox.service";
import { notify } from "@/modules/notifications/services/notification.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function actorWith(
  id: string,
  assignments: Actor["assignments"],
): Actor {
  return { id, status: "ACTIVE", campusId: null, campusKey: "GK", assignments };
}

suite("notification member/admin separation", () => {
  let campusId = "";
  let firstUnitId = "";
  let secondUnitId = "";
  let memberAdminId = "";
  let unitHeadId = "";
  let outsiderId = "";
  let memberNotificationId = "";
  let campusAdminNotificationId = "";
  let unitAdminNotificationId = "";
  let otherUnitNotificationId = "";
  let unitHeadNotificationId = "";
  let bossoUserId = "";
  let bossoNotificationId = "";
  let campusActor: Actor;
  let unitHeadActor: Actor;
  let outsiderActor: Actor;
  let superActor: Actor;

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const units = await prisma.unit.findMany({
      where: { campusId, isActive: true },
      select: { id: true },
      orderBy: { name: "asc" },
      take: 2,
    });
    if (units.length < 2) throw new Error("Two GK units are required for this test");
    firstUnitId = units[0]!.id;
    secondUnitId = units[1]!.id;

    const [memberAdmin, unitHead, outsider] = await Promise.all([
      prisma.user.create({ data: { name: `QA Notify Admin ${suffix}`, email: `qa-notify-admin-${suffix}@example.com`, campusId, status: "ACTIVE" } }),
      prisma.user.create({ data: { name: `QA Notify Unit Head ${suffix}`, email: `qa-notify-head-${suffix}@example.com`, campusId, status: "ACTIVE" } }),
      prisma.user.create({ data: { name: `QA Notify Outsider ${suffix}`, email: `qa-notify-outsider-${suffix}@example.com`, campusId, status: "ACTIVE" } }),
    ]);
    memberAdminId = memberAdmin.id;
    unitHeadId = unitHead.id;
    outsiderId = outsider.id;

    campusActor = actorWith(memberAdminId, [{
      roleId: "qa-campus-role",
      roleKey: "CAMPUS_PRESIDENT",
      scopeType: "CAMPUS",
      campusId,
      permissions: ["members:read"] as PermissionKey[],
    }]);
    unitHeadActor = actorWith(unitHeadId, [{
      roleId: "qa-unit-role",
      roleKey: "UNIT_HEAD",
      scopeType: "UNIT",
      unitId: firstUnitId,
      permissions: ["units:manage"] as PermissionKey[],
    }]);
    outsiderActor = actorWith(outsiderId, []);
    superActor = { ...actorWith(memberAdminId, []), isSuperAdmin: true };

    const bossoDb = prisma;
    const bossoCampus = await bossoDb.campus.findUniqueOrThrow({ where: { key: "BOSSO" } });
    const bossoUser = await bossoDb.user.create({
      data: { name: `QA Notify Bosso ${suffix}`, email: `qa-notify-bosso-${suffix}@example.com`, campusId: bossoCampus.id, status: "ACTIVE" },
    });
    bossoUserId = bossoUser.id;
    const bossoNotification = await bossoDb.notification.create({
      data: {
        userId: bossoUserId,
        title: "Bosso admin review",
        body: "A Bosso campus administrative review.",
        category: "SYSTEM",
        recipientContext: "ADMIN",
        recipientScopeType: "CAMPUS",
        recipientScopeId: bossoCampus.id,
        scopeCampusId: bossoCampus.id,
      },
    });
    bossoNotificationId = bossoNotification.id;

    const [memberNotification, campusAdmin, unitAdmin, otherUnit, unitHeadNotification] = await Promise.all([
      prisma.notification.create({
        data: {
          userId: memberAdminId,
          title: "Member program update",
          body: "A member-facing program update.",
          category: "PROGRAM",
          recipientContext: "MEMBER",
        },
      }),
      prisma.notification.create({
        data: {
          userId: memberAdminId,
          title: "Campus admin review",
          body: "A campus-wide administrative review.",
          category: "SYSTEM",
          recipientContext: "ADMIN",
          recipientScopeType: "CAMPUS",
          recipientScopeId: campusId,
          scopeCampusId: campusId,
        },
      }),
      prisma.notification.create({
        data: {
          userId: memberAdminId,
          title: "Unit admin review",
          body: "A unit administrative review.",
          category: "MEMBERSHIP",
          recipientContext: "ADMIN",
          recipientScopeType: "UNIT",
          recipientScopeId: firstUnitId,
          scopeCampusId: campusId,
        },
      }),
      prisma.notification.create({
        data: {
          userId: unitHeadId,
          title: "Other unit admin review",
          body: "A different unit's administrative review.",
          category: "MEMBERSHIP",
          recipientContext: "ADMIN",
          recipientScopeType: "UNIT",
          recipientScopeId: secondUnitId,
          scopeCampusId: campusId,
        },
      }),
      prisma.notification.create({
        data: {
          userId: unitHeadId,
          title: "My unit admin review",
          body: "This unit's administrative review.",
          category: "MEMBERSHIP",
          recipientContext: "ADMIN",
          recipientScopeType: "UNIT",
          recipientScopeId: firstUnitId,
          scopeCampusId: campusId,
        },
      }),
    ]);
    memberNotificationId = memberNotification.id;
    campusAdminNotificationId = campusAdmin.id;
    unitAdminNotificationId = unitAdmin.id;
    otherUnitNotificationId = otherUnit.id;
    unitHeadNotificationId = unitHeadNotification.id;
  });

  afterAll(async () => {
    if (memberNotificationId) await prisma.notification.deleteMany({ where: { id: { in: [memberNotificationId, campusAdminNotificationId, unitAdminNotificationId, otherUnitNotificationId, unitHeadNotificationId] } } });
    if (memberAdminId) await prisma.notification.deleteMany({ where: { userId: { in: [memberAdminId, unitHeadId, outsiderId] } } });
    if (memberAdminId) await prisma.user.deleteMany({ where: { id: { in: [memberAdminId, unitHeadId, outsiderId] } } });
    if (bossoUserId) {
      const bossoDb = prisma;
      await bossoDb.notification.deleteMany({ where: { id: bossoNotificationId } });
      await bossoDb.user.deleteMany({ where: { id: bossoUserId } });
    }
  });

  it("keeps member and admin notifications in separate inboxes", async () => {
    const memberInbox = await getNotificationInbox(campusActor, { context: "MEMBER" });
    expect(memberInbox.notifications.map((row) => row.id)).toEqual([memberNotificationId]);

    const adminInbox = await getNotificationInbox(campusActor, { context: "ADMIN" });
    expect(new Set(adminInbox.notifications.map((row) => row.id))).toEqual(new Set([campusAdminNotificationId, unitAdminNotificationId]));
    expect(adminInbox.notifications.map((row) => row.id)).not.toContain(memberNotificationId);
  });

  it("limits a unit head to their own unit admin notifications", async () => {
    const inbox = await getNotificationInbox(unitHeadActor, { context: "ADMIN" });
    expect(inbox.notifications.map((row) => row.id)).toEqual([unitHeadNotificationId]);
    expect(inbox.notifications.map((row) => row.id)).not.toContain(otherUnitNotificationId);
    expect(inbox.notifications.map((row) => row.id)).not.toContain(campusAdminNotificationId);
  });

  it("does not expose the Admin inbox to a member without an administrative assignment", async () => {
    const inbox = await getNotificationInbox(outsiderActor, { context: "ADMIN" });
    expect(inbox.notifications).toEqual([]);
    expect(inbox.total).toBe(0);
  });

  it("marks all read only in the selected category and authorized scope", async () => {
    await markAllNotificationsRead(campusActor, "MEMBER");
    const memberRows = await prisma.notification.findMany({ where: { id: { in: [memberNotificationId, campusAdminNotificationId, unitAdminNotificationId] } } });
    expect(memberRows.find((row) => row.id === memberNotificationId)?.readAt).not.toBeNull();
    expect(memberRows.find((row) => row.id === campusAdminNotificationId)?.readAt).toBeNull();
    expect(memberRows.find((row) => row.id === unitAdminNotificationId)?.readAt).toBeNull();

    await markAllNotificationsRead(campusActor, "ADMIN");
    const afterAdmin = await prisma.notification.findMany({ where: { id: { in: [memberNotificationId, campusAdminNotificationId, unitAdminNotificationId] } } });
    expect(afterAdmin.find((row) => row.id === campusAdminNotificationId)?.readAt).not.toBeNull();
    expect(afterAdmin.find((row) => row.id === unitAdminNotificationId)?.readAt).not.toBeNull();

    const untouched = await prisma.notification.findUniqueOrThrow({ where: { id: otherUnitNotificationId } });
    expect(untouched.readAt).toBeNull();
  });

  it("marks one member notification read even when the UI supplies a display campus", async () => {
    const [first, second] = await Promise.all([
      prisma.notification.create({
        data: { userId: memberAdminId, title: `Member read target ${suffix}`, body: "Read me.", category: "PROGRAM", recipientContext: "MEMBER" },
      }),
      prisma.notification.create({
        data: { userId: memberAdminId, title: `Member untouched ${suffix}`, body: "Leave me unread.", category: "PROGRAM", recipientContext: "MEMBER" },
      }),
    ]);
    try {
      const result = await markNotificationRead(campusActor, first.id, "MEMBER", "GK");
      expect(result.updated).toBe(1);
      expect((await prisma.notification.findUniqueOrThrow({ where: { id: first.id } })).readAt).not.toBeNull();
      expect((await prisma.notification.findUniqueOrThrow({ where: { id: second.id } })).readAt).toBeNull();
    } finally {
      await prisma.notification.deleteMany({ where: { id: { in: [first.id, second.id] } } });
    }
  });

  it("refuses to mark another scope's admin notification as read", async () => {
    const result = await markNotificationRead(unitHeadActor, otherUnitNotificationId, "ADMIN");
    expect(result.updated).toBe(0);
    const row = await prisma.notification.findUniqueOrThrow({ where: { id: otherUnitNotificationId } });
    expect(row.readAt).toBeNull();
  });

  it("aggregates admin notifications across campuses only for the Super Administrator", async () => {
    const inbox = await getNotificationInbox(superActor, { context: "ADMIN" });
    const bossoRow = inbox.notifications.find((row) => row.id === bossoNotificationId);
    expect(bossoRow?.campusKey).toBe("BOSSO");
    expect(inbox.notifications.map((row) => row.id)).toContain(campusAdminNotificationId);

    const campusInbox = await getNotificationInbox(campusActor, { context: "ADMIN" });
    expect(campusInbox.notifications.map((row) => row.id)).not.toContain(bossoNotificationId);

    const marked = await markNotificationRead(superActor, bossoNotificationId, "ADMIN", "BOSSO");
    expect(marked.updated).toBe(1);
  });

  it("persists explicit context and scope when creating notifications", async () => {
    await notify({
      userId: unitHeadId,
      title: `Scoped admin notification ${suffix}`,
      body: "Scoped to one unit.",
      category: "MEMBERSHIP",
      context: "ADMIN",
      scope: { type: "UNIT", id: firstUnitId, campusId },
    });
    const row = await prisma.notification.findFirstOrThrow({
      where: { userId: unitHeadId, title: `Scoped admin notification ${suffix}` },
    });
    expect(row.recipientContext).toBe("ADMIN");
    expect(row.recipientScopeType).toBe("UNIT");
    expect(row.recipientScopeId).toBe(firstUnitId);
    expect(row.scopeCampusId).toBe(campusId);
  });
});
