import { describe, expect, it } from "vitest";
import { notificationDestination } from "@/lib/dashboard/notification-destination";

describe("notificationDestination", () => {
  it("keeps member notifications inside the member portal", () => {
    expect(notificationDestination({ variant: "member", mode: "member" })).toBe("/notifications");
  });

  it("uses the ordinary admin inbox for an administrative workspace", () => {
    expect(notificationDestination({ variant: "admin", mode: "admin" })).toBe("/admin/notifications");
  });

  it("uses the system inbox for the Super Administrator even through the admin shell", () => {
    expect(notificationDestination({ variant: "admin", mode: "admin", isSuperAdmin: true })).toBe("/super-admin/system/notifications");
  });
});
