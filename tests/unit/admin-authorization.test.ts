import { describe, expect, it } from "vitest";
import {
  canManageAdministrativeAssignments,
  hasAdministrativeAssignment,
  type Actor,
} from "@/lib/rbac/authorize";
import type { RoleAssignmentLike } from "@/lib/rbac/permissions";
import {
  adminLandingPath,
  adminPositionLabel,
  isMemberAdminRole,
} from "@/modules/administration/admin-positions";

function actor(assignments: RoleAssignmentLike[], overrides: Partial<Actor> = {}): Actor {
  return { id: "user-1", status: "ACTIVE", campusId: "gk", assignments, ...overrides };
}

const president: RoleAssignmentLike = {
  roleId: "role-president",
  roleKey: "CAMPUS_PRESIDENT",
  scopeType: "CAMPUS",
  campusId: "gk",
  permissions: ["members:read", "leadership:manage"],
};

const vicePresident: RoleAssignmentLike = { ...president, roleId: "role-vice", roleKey: "CAMPUS_VICE_PRESIDENT" };
const generalSecretary: RoleAssignmentLike = {
  ...president,
  roleId: "role-secretary",
  roleKey: "CAMPUS_GENERAL_SECRETARY",
};
const unitHead: RoleAssignmentLike = {
  roleId: "role-unit",
  roleKey: "UNIT_HEAD",
  scopeType: "UNIT",
  unitId: "unit-1",
  campusId: "gk",
  permissions: ["units:manage"],
};
const memberRole: RoleAssignmentLike = {
  roleId: "role-member",
  roleKey: "MEMBER",
  scopeType: "CAMPUS",
  campusId: "gk",
  permissions: [],
};
const expiredPresident: RoleAssignmentLike = {
  ...president,
  effectiveUntil: new Date("2020-01-01T00:00:00Z"),
};

describe("member-based administrative access", () => {
  it("requires an active administrative assignment, not a tag or member role", () => {
    expect(hasAdministrativeAssignment(actor([president]))).toBe(true);
    expect(hasAdministrativeAssignment(actor([unitHead]))).toBe(true);
    expect(hasAdministrativeAssignment(actor([memberRole]))).toBe(false);
    expect(hasAdministrativeAssignment(actor([expiredPresident]))).toBe(false);
    expect(hasAdministrativeAssignment(actor([president], { status: "SUSPENDED" }))).toBe(false);
    expect(hasAdministrativeAssignment(actor([], { isSuperAdmin: true }))).toBe(true);
  });

  it("lets only President, Vice-President or Super Administrator manage assignments", () => {
    expect(canManageAdministrativeAssignments(actor([president]), "gk")).toBe(true);
    expect(canManageAdministrativeAssignments(actor([vicePresident]), "gk")).toBe(true);
    expect(canManageAdministrativeAssignments(actor([generalSecretary]), "gk")).toBe(false);
    expect(canManageAdministrativeAssignments(actor([unitHead]), "gk")).toBe(false);
    expect(canManageAdministrativeAssignments(actor([president]), "bosso")).toBe(false);
    expect(canManageAdministrativeAssignments(actor([president]), null)).toBe(false);
    expect(canManageAdministrativeAssignments(actor([], { isSuperAdmin: true }), "bosso")).toBe(true);
    expect(canManageAdministrativeAssignments(actor([expiredPresident]), "gk")).toBe(false);
  });

  it("keeps member admin roles distinct from the environment Super Administrator", () => {
    expect(isMemberAdminRole("CAMPUS_PRESIDENT")).toBe(true);
    expect(isMemberAdminRole("UNIT_HEAD")).toBe(true);
    expect(isMemberAdminRole("FAMILY_HEAD")).toBe(true);
    expect(isMemberAdminRole("SUPER_ADMIN")).toBe(false);
    expect(isMemberAdminRole("MEMBER")).toBe(false);
  });
});

describe("administrator position labels and landing paths", () => {
  it("labels campus, unit and FYB positions", () => {
    expect(
      adminPositionLabel({
        id: "a1",
        role: { key: "CAMPUS_PRESIDENT" },
        scopeType: "CAMPUS",
        campusId: "gk",
        unitId: null,
        familyId: null,
        dcgGroupId: null,
        campus: { key: "GK", name: "Gidan Kwano" },
      }),
    ).toBe("President — GK Campus");

    expect(
      adminPositionLabel({
        id: "a2",
        role: { key: "UNIT_HEAD" },
        scopeType: "UNIT",
        campusId: "gk",
        unitId: "u1",
        familyId: null,
        dcgGroupId: null,
        campus: { key: "GK", name: "Gidan Kwano" },
        unit: { name: "Prayer", headDesignation: "Prayer Cord" },
      }),
    ).toBe("Prayer Cord — Prayer, GK Campus");

    expect(
      adminPositionLabel({
        id: "a3",
        role: { key: "FAMILY_HEAD" },
        scopeType: "FAMILY",
        campusId: "gk",
        unitId: null,
        familyId: "f1",
        dcgGroupId: null,
        campus: { key: "GK", name: "Gidan Kwano" },
        family: { academicLevel: "500", identity: { name: "Beacon" } },
      }),
    ).toBe("Beacon Forum Head (FYB Cord) — GK Campus");
  });

  it("lands scoped administrators on their own resource", () => {
    expect(
      adminLandingPath({
        assignmentId: "a1",
        roleKey: "UNIT_HEAD",
        label: "Prayer Cord",
        scopeType: "UNIT",
        campusId: "gk",
        unitId: "unit-1",
        familyId: null,
        dcgGroupId: null,
      }),
    ).toBe("/admin/units/unit-1");
    expect(
      adminLandingPath({
        assignmentId: "a2",
        roleKey: "FAMILY_HEAD",
        label: "Parah Forum Head",
        scopeType: "FAMILY",
        campusId: "gk",
        unitId: null,
        familyId: "family-1",
        dcgGroupId: null,
      }),
    ).toBe("/admin/families/family-1");
  });
});
