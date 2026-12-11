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

describe("notification recipient scope", () => {
  it("lets the Super Administrator update any administrative notification", () => {
    expect(notificationRecipientWhere(superAdmin, "ADMIN")).toEqual({ recipientContext: "ADMIN" });
  });

  it("keeps the Super Administrator member inbox tied to its own recipient id", () => {
    expect(notificationRecipientWhere(superAdmin, "MEMBER")).toEqual({
      userId: "super_admin",
      recipientContext: "MEMBER",
    });
  });

  it("keeps ordinary administrators limited to their own notifications and scope", () => {
    expect(notificationRecipientWhere(campusAdmin, "ADMIN")).toMatchObject({
      userId: "admin-1",
      recipientContext: "ADMIN",
    });
  });

  it("adds the read filter without dropping the recipient scope", () => {
    expect(notificationWhereForActor(superAdmin, { context: "ADMIN", filter: "unread" })).toEqual({
      recipientContext: "ADMIN",
      readAt: null,
    });
  });
});
