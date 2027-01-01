import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/rbac/authorize";
import { notificationRecipientWhere, notificationWhereForActor } from "@/modules/notifications/services/notification-inbox.service";

const superAdmin: Actor = {
  id: "super_admin",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [],
};

const campusAdmin: Actor = {
  id: "admin-1",
  status: "ACTIVE",
  campusId: "campus-gk",
  campusKey: "GK",
  assignments: [],
};

function andParts(where: { AND?: unknown }): unknown[] {
  return Array.isArray(where.AND) ? where.AND : [];
}

function expectActiveExpiry(where: { AND?: unknown }) {
  expect(where.AND).toEqual([
    expect.any(Object),
    { OR: [{ expiresAt: null }, { expiresAt: { gt: expect.any(Date) } }] },
  ]);
}

describe("notification recipient scope", () => {
  it("lets the Super Administrator update any administrative notification", () => {
    const where = notificationRecipientWhere(superAdmin, "ADMIN");
    expect(andParts(where)[0]).toEqual({ recipientContext: "ADMIN" });
    expectActiveExpiry(where);
  });

  it("keeps the Super Administrator member inbox tied to its own recipient id", () => {
    const where = notificationRecipientWhere(superAdmin, "MEMBER");
    expect(andParts(where)[0]).toEqual({ userId: "super_admin", recipientContext: "MEMBER" });
    expectActiveExpiry(where);
  });

  it("keeps ordinary administrators limited to their own notifications and scope", () => {
    const where = notificationRecipientWhere(campusAdmin, "ADMIN");
    expect(andParts(where)[0]).toMatchObject({ userId: "admin-1", recipientContext: "ADMIN" });
    expectActiveExpiry(where);
  });

  it("adds the read filter without dropping the recipient scope", () => {
    const where = notificationWhereForActor(superAdmin, { context: "ADMIN", filter: "unread" });
    expect(where.readAt).toBeNull();
    expect(andParts(where)[0]).toEqual({ recipientContext: "ADMIN" });
    expectActiveExpiry(where);
  });
});
