import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/rbac/authorize";
import type { RoleAssignmentLike } from "@/lib/rbac/permissions";
import {
  canManageDcgCell,
  canManageDcgFacilitators,
  canManageDcgMembership,
  canManageDcgWide,
  canManageDcgWideContent,
  isGenderEligible,
} from "@/modules/dcg/dcg.service";
import {
  canDeleteAnnouncement,
  canPublishAnnouncement,
  canViewAnnouncement,
  memberAudienceWhere,
  validateAnnouncementScope,
} from "@/modules/announcements/announcement.rules";

const campusAdmin: RoleAssignmentLike = {
  roleId: "r-admin",
  roleKey: "CAMPUS_PRESIDENT",
  scopeType: "CAMPUS",
  campusId: "gk",
  permissions: ["dcg:manage", "dcg:content.manage", "dcg:facilitator.manage", "announcements:manage"],
};

const facilitator: RoleAssignmentLike = {
  roleId: "r-fac",
  roleKey: "DCG_FACILITATOR",
  scopeType: "DCG",
  campusId: "gk",
  dcgGroupId: "cell-a",
  permissions: ["dcg:cell.manage", "dcg:membership.decide", "attendance:manage"],
};

const otherFacilitator: RoleAssignmentLike = {
  ...facilitator,
  roleId: "r-fac-b",
  dcgGroupId: "cell-b",
};

const actor = (assignments: RoleAssignmentLike[]): Actor => ({
  id: "u1",
  status: "ACTIVE",
  campusId: "gk",
  assignments,
});

const cellA = { campusId: "gk", id: "cell-a" };
const cellB = { campusId: "gk", id: "cell-b" };

describe("DCG scoped administration", () => {
  it("campus DCG managers can manage every cell in their campus", () => {
    expect(canManageDcgWide(actor([campusAdmin]), "gk")).toBe(true);
    expect(canManageDcgWide(actor([campusAdmin]), "bosso")).toBe(false);
    expect(canManageDcgCell(actor([campusAdmin]), cellA)).toBe(true);
    expect(canManageDcgCell(actor([campusAdmin]), cellB)).toBe(true);
  });

  it("a facilitator can manage only the assigned cell", () => {
    expect(canManageDcgCell(actor([facilitator]), cellA)).toBe(true);
    expect(canManageDcgCell(actor([facilitator]), cellB)).toBe(false);
    expect(canManageDcgCell(actor([otherFacilitator]), cellA)).toBe(false);
    expect(canManageDcgMembership(actor([facilitator]), cellA)).toBe(true);
    expect(canManageDcgMembership(actor([facilitator]), cellB)).toBe(false);
  });

  it("facilitator assignment is a campus-level operation", () => {
    expect(canManageDcgFacilitators(actor([campusAdmin]), "gk")).toBe(true);
    expect(canManageDcgFacilitators(actor([facilitator]), "gk")).toBe(false);
  });

  it("DCG-wide content requires an explicit content permission", () => {
    expect(canManageDcgWideContent(actor([campusAdmin]), "gk")).toBe(true);
    expect(canManageDcgWideContent(actor([facilitator]), "gk")).toBe(false);
  });
});

describe("DCG gender composition", () => {
  it("mixed cells accept either gender", () => {
    expect(isGenderEligible("MIXED", "MALE")).toBe(true);
    expect(isGenderEligible("MIXED", "FEMALE")).toBe(true);
  });
  it("single-gender cells reject the opposite gender and unknown gender", () => {
    expect(isGenderEligible("MALE_ONLY", "MALE")).toBe(true);
    expect(isGenderEligible("MALE_ONLY", "FEMALE")).toBe(false);
    expect(isGenderEligible("FEMALE_ONLY", "FEMALE")).toBe(true);
    expect(isGenderEligible("FEMALE_ONLY", null)).toBe(false);
  });
});

describe("DCG announcement audiences", () => {
  const announcement = (overrides: Record<string, unknown> = {}) => ({
    audience: "DCG" as const,
    campusId: "gk",
    dcgGroupId: "cell-a",
    status: "PUBLISHED" as const,
    ...overrides,
  });

  it("cell announcements require membership of that cell", () => {
    expect(canViewAnnouncement({ userId: "u", status: "ACTIVE", dcgGroupIds: ["cell-b"] }, announcement())).toBe(false);
    expect(canViewAnnouncement({ userId: "u", status: "ACTIVE", dcgGroupIds: ["cell-a"] }, announcement())).toBe(true);
  });

  it("campus-wide DCG announcements require a DCG membership on the same campus", () => {
    const campusWide = announcement({ audience: "DCG_ALL", dcgGroupId: null });
    expect(canViewAnnouncement({ userId: "u", status: "ACTIVE", campusId: "gk", dcgGroupIds: [] }, campusWide)).toBe(false);
    expect(canViewAnnouncement({ userId: "u", status: "ACTIVE", campusId: "gk", dcgGroupIds: ["cell-a"] }, campusWide)).toBe(true);
    expect(canViewAnnouncement({ userId: "u", status: "ACTIVE", campusId: "bosso", dcgGroupIds: ["cell-a"] }, campusWide)).toBe(false);
  });

  it("only DCG content managers publish campus-wide DCG announcements", () => {
    expect(canPublishAnnouncement(actor([campusAdmin]), announcement({ audience: "DCG_ALL", dcgGroupId: null }))).toBe(true);
    expect(canPublishAnnouncement(actor([facilitator]), announcement({ audience: "DCG_ALL", dcgGroupId: null }))).toBe(false);
  });

  it("facilitators publish only to their own cell", () => {
    expect(canPublishAnnouncement(actor([facilitator]), announcement())).toBe(true);
    expect(canPublishAnnouncement(actor([facilitator]), announcement({ dcgGroupId: "cell-b" }))).toBe(false);
  });

  it("campus-wide DCG announcements require a campus and are deletable by content managers", () => {
    expect(validateAnnouncementScope(announcement({ audience: "DCG_ALL", campusId: null, dcgGroupId: null }))).toBe("CAMPUS_REQUIRED");
    expect(canDeleteAnnouncement(actor([campusAdmin]), announcement({ audience: "DCG_ALL", dcgGroupId: null }))).toBe(true);
    expect(canDeleteAnnouncement(actor([facilitator]), announcement({ audience: "DCG_ALL", dcgGroupId: null }))).toBe(false);
  });

  it("member query filters DCG_ALL only for members with a DCG cell", () => {
    const withoutCell = JSON.stringify(memberAudienceWhere({ userId: "u", campusId: "gk", dcgGroupIds: [] }));
    const withCell = JSON.stringify(memberAudienceWhere({ userId: "u", campusId: "gk", dcgGroupIds: ["cell-a"] }));
    expect(withoutCell).not.toContain("DCG_ALL");
    expect(withCell).toContain("DCG_ALL");
  });
});
