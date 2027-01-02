import { describe, expect, it } from "vitest";
import type { Actor } from "@/lib/rbac/authorize";
import type { RoleAssignmentLike } from "@/lib/rbac/permissions";
import { announcementAudiences, permissionScope } from "@/lib/api/mobile-admin";

function actor(assignments: RoleAssignmentLike[], overrides: Partial<Actor> = {}): Actor {
  return { id: "user-mobile", status: "ACTIVE", campusId: "gk", assignments, ...overrides };
}

const campusAdmin: RoleAssignmentLike = {
  roleId: "role-president",
  roleKey: "CAMPUS_PRESIDENT",
  scopeType: "CAMPUS",
  campusId: "gk",
  permissions: ["announcements:manage", "programs:manage", "attendance:manage", "members:read"],
};

const unitHead: RoleAssignmentLike = {
  roleId: "role-unit-head",
  roleKey: "UNIT_HEAD",
  scopeType: "UNIT",
  unitId: "unit-prayer",
  campusId: "gk",
  permissions: ["announcements:manage", "programs:manage", "attendance:manage"],
};

const familyHead: RoleAssignmentLike = {
  roleId: "role-family-head",
  roleKey: "FAMILY_HEAD",
  scopeType: "FAMILY",
  familyId: "family-beacon",
  campusId: "gk",
  permissions: ["announcements:manage", "programs:manage", "attendance:manage"],
};

const dcgFacilitator: RoleAssignmentLike = {
  roleId: "role-dcg",
  roleKey: "DCG_FACILITATOR",
  scopeType: "DCG",
  dcgGroupId: "dcg-1",
  campusId: "gk",
  permissions: ["attendance:manage"],
};

describe("mobile administrative audiences", () => {
  it("keeps campus administrators inside their campus and cross-campus audiences away", () => {
    expect(announcementAudiences(actor([campusAdmin]))).toEqual(["CAMPUS", "PUBLIC", "DCG"]);
    expect(announcementAudiences(actor([campusAdmin]))).not.toContain("BOTH_CAMPUSES");
    expect(announcementAudiences(actor([campusAdmin]))).not.toContain("ALL_MEMBERS");
  });

  it("allows a unit head to publish only to that unit", () => {
    expect(announcementAudiences(actor([unitHead]))).toEqual(["UNIT"]);
  });

  it("allows a family head to publish only to that family", () => {
    expect(announcementAudiences(actor([familyHead]))).toEqual(["FAMILY"]);
  });

  it("gives system administrators the full audience set", () => {
    expect(announcementAudiences(actor([], { isSuperAdmin: true }))).toContain("BOTH_CAMPUSES");
    expect(announcementAudiences(actor([], { isSuperAdmin: true }))).toContain("ALL_MEMBERS");
  });

  it("does not derive administrative audiences from an ordinary member role", () => {
    const member: RoleAssignmentLike = {
      roleId: "role-member",
      roleKey: "MEMBER",
      scopeType: "CAMPUS",
      campusId: "gk",
      permissions: [],
    };
    expect(announcementAudiences(actor([member]))).toEqual([]);
  });
});

describe("mobile permission scopes", () => {
  it("separates campus, unit, family and DCG scopes", () => {
    expect(permissionScope(actor([campusAdmin]), "announcements:manage")).toMatchObject({
      all: false,
      campusIds: ["gk"],
      unitIds: [],
      familyIds: [],
    });
    expect(permissionScope(actor([unitHead]), "attendance:manage")).toMatchObject({
      campusIds: [],
      unitIds: ["unit-prayer"],
    });
    expect(permissionScope(actor([familyHead]), "programs:manage")).toMatchObject({
      familyIds: ["family-beacon"],
    });
    expect(permissionScope(actor([dcgFacilitator]), "attendance:manage")).toMatchObject({
      dcgGroupIds: ["dcg-1"],
    });
  });

  it("requires the exact permission and ignores an unrelated assignment", () => {
    expect(permissionScope(actor([unitHead]), "members:manage").unitIds).toEqual([]);
    expect(permissionScope(actor([], { isSuperAdmin: true }), "system:manage").all).toBe(true);
  });
});
