import { describe, expect, it } from "vitest";
import { canDeleteAnnouncement, canPublishAnnouncement, canViewAnnouncement } from "@/modules/announcements/announcement.rules";
import type { Actor } from "@/lib/rbac/authorize";

const campusAdmin: Actor = {
  id: "admin",
  status: "ACTIVE",
  campusId: "gk",
  assignments: [{
    roleId: "r",
    roleKey: "CAMPUS_PRESIDENT",
    scopeType: "CAMPUS",
    campusId: "gk",
    permissions: ["announcements:manage"],
  }],
};

const unitHead: Actor = {
  id: "head",
  status: "ACTIVE",
  campusId: "gk",
  assignments: [{
    roleId: "ru",
    roleKey: "UNIT_HEAD",
    scopeType: "UNIT",
    unitId: "unit-a",
    permissions: ["announcements:manage"],
  }],
};

const scope = (overrides: Record<string, unknown> = {}) => ({
  audience: "CAMPUS" as const,
  campusId: "gk",
  status: "PUBLISHED" as const,
  ...overrides,
});

describe("announcement audience visibility", () => {
  it("public announcements are visible without an account", () => {
    expect(canViewAnnouncement(null, scope({ audience: "PUBLIC", campusId: null }))).toBe(true);
  });
  it("member announcements require an active account", () => {
    expect(canViewAnnouncement(null, scope({ audience: "ALL_MEMBERS" }))).toBe(false);
    expect(canViewAnnouncement({ userId: "u", status: "ACTIVE" }, scope({ audience: "ALL_MEMBERS" }))).toBe(true);
  });
  it("campus announcements are campus-scoped", () => {
    const viewer = { userId: "u", status: "ACTIVE" as const, campusId: "bosso" };
    expect(canViewAnnouncement(viewer, scope())).toBe(false);
    expect(canViewAnnouncement({ ...viewer, campusId: "gk" }, scope())).toBe(true);
  });
  it("unit announcements require unit membership", () => {
    const announcement = scope({ audience: "UNIT", unitId: "unit-a" });
    expect(canViewAnnouncement({ userId: "u", status: "ACTIVE", unitIds: ["unit-b"] }, announcement)).toBe(false);
    expect(canViewAnnouncement({ userId: "u", status: "ACTIVE", unitIds: ["unit-a"] }, announcement)).toBe(true);
  });
  it("expired announcements are hidden", () => {
    expect(canViewAnnouncement(null, scope({ audience: "PUBLIC", expiresAt: new Date("2020-01-01") }))).toBe(false);
  });
});

describe("announcement publishing authority", () => {
  it("campus administrator publishes campus announcements for their campus only", () => {
    expect(canPublishAnnouncement(campusAdmin, scope())).toBe(true);
    expect(canPublishAnnouncement(campusAdmin, scope({ campusId: "bosso" }))).toBe(false);
  });
  it("campus administrator cannot publish fellowship-wide announcements", () => {
    expect(canPublishAnnouncement(campusAdmin, scope({ audience: "ALL_MEMBERS" }))).toBe(false);
  });
  it("unit head publishes only to their unit", () => {
    expect(canPublishAnnouncement(unitHead, scope({ audience: "UNIT", unitId: "unit-a" }))).toBe(true);
    expect(canPublishAnnouncement(unitHead, scope({ audience: "UNIT", unitId: "unit-b" }))).toBe(false);
  });
  it("unit head cannot publish to a family", () => {
    expect(canPublishAnnouncement(unitHead, scope({ audience: "FAMILY", familyId: "family-a" }))).toBe(false);
  });
});

describe("announcement deletion authority", () => {
  it("unit head deletes only announcements inside their unit", () => {
    expect(canDeleteAnnouncement(unitHead, scope({ audience: "UNIT", unitId: "unit-a" }))).toBe(true);
    expect(canDeleteAnnouncement(unitHead, scope({ audience: "UNIT", unitId: "unit-b" }))).toBe(false);
    expect(canDeleteAnnouncement(unitHead, scope({ audience: "CAMPUS", unitId: null }))).toBe(false);
  });
  it("campus administrator cannot permanently delete campus announcements without system authority", () => {
    expect(canDeleteAnnouncement(campusAdmin, scope())).toBe(false);
  });
});
