import { describe, expect, it } from "vitest";
import {
  can,
  canReadMember,
  canManageMember,
  campusIdsFor,
  familyIdsFor,
  hasAdminAccess,
  unitIdsFor,
  type Actor,
} from "@/lib/rbac/authorize";
import type { RoleAssignmentLike } from "@/lib/rbac/permissions";
import { designationsForFamilyHead, designationsForPosition } from "@/lib/rbac/designations";

function actorWith(assignments: RoleAssignmentLike[], overrides: Partial<Actor> = {}): Actor {
  return { id: "u1", status: "ACTIVE", assignments, ...overrides };
}

const gkPresident: RoleAssignmentLike = {
  roleId: "r-president", roleKey: "CAMPUS_PRESIDENT", scopeType: "CAMPUS", campusId: "gk",
  permissions: ["members:read", "members:read.contact", "members:manage", "programs:manage", "announcements:manage"],
};
const bossoPresident: RoleAssignmentLike = {
  roleId: "r-president-b", roleKey: "CAMPUS_PRESIDENT", scopeType: "CAMPUS", campusId: "bosso",
  permissions: ["members:read", "members:read.contact", "members:manage"],
};
const gkFinancialSecretary: RoleAssignmentLike = {
  roleId: "r-fin", roleKey: "CAMPUS_FINANCIAL_SECRETARY", scopeType: "CAMPUS", campusId: "gk",
  permissions: ["members:read"],
};
const unitHeadA: RoleAssignmentLike = {
  roleId: "r-unit-a", roleKey: "UNIT_HEAD", scopeType: "UNIT", unitId: "unit-a",
  permissions: ["units:manage", "units:membership.decide", "members:read", "attendance:manage"],
};
const familyHeadA: RoleAssignmentLike = {
  roleId: "r-family-a", roleKey: "FAMILY_HEAD", scopeType: "FAMILY", familyId: "family-a",
  permissions: ["families:manage", "families:membership.decide", "members:read", "attendance:manage"],
};
const brothersCord: RoleAssignmentLike = {
  roleId: "r-brothers", roleKey: "CAMPUS_BROTHERS_CORD", scopeType: "CAMPUS", campusId: "gk",
  permissions: ["members:read.brothers", "members:manage.brothers"], genderScope: "MALE",
};
const sistersCord: RoleAssignmentLike = {
  roleId: "r-sisters", roleKey: "CAMPUS_SISTERS_WELFARE_CORD", scopeType: "CAMPUS", campusId: "gk",
  permissions: ["members:read.sisters", "members:manage.sisters"], genderScope: "FEMALE",
};
const superAdmin: RoleAssignmentLike = {
  roleId: "r-super", roleKey: "SUPER_ADMIN", scopeType: "SYSTEM",
  permissions: ["system:manage", "members:read", "members:read.contact", "audit:read"],
};

describe("campus isolation", () => {
  it("GK administrator cannot read Bosso member records", () => {
    const gk = actorWith([gkPresident]);
    expect(can(gk, "members:read", { campusId: "bosso" })).toBe(false);
    expect(can(gk, "members:read.contact", { campusId: "bosso" })).toBe(false);
  });
  it("Bosso administrator cannot read GK member records", () => {
    expect(can(actorWith([bossoPresident]), "members:read", { campusId: "gk" })).toBe(false);
  });
  it("public visitor cannot read member data", () => {
    expect(can(null, "members:read", { campusId: "gk" })).toBe(false);
  });
});

describe("unit scoping", () => {
  it("unit head manages only their unit", () => {
    const head = actorWith([unitHeadA]);
    expect(can(head, "units:manage", { unitId: "unit-a" })).toBe(true);
    expect(can(head, "units:manage", { unitId: "unit-b" })).toBe(false);
    expect(can(head, "units:membership.decide", { unitId: "unit-b" })).toBe(false);
  });
  it("unit head can read a member in their own unit but not another unit", () => {
    const head = actorWith([unitHeadA]);
    expect(canReadMember(head, { campusId: "gk", gender: "MALE", unitIds: ["unit-a"] })).toBe(true);
    expect(canReadMember(head, { campusId: "gk", gender: "MALE", unitIds: ["unit-b"] })).toBe(false);
  });
  it("unit head cannot manage family or campus records", () => {
    const head = actorWith([unitHeadA]);
    expect(can(head, "families:manage", { familyId: "family-a" })).toBe(false);
    expect(can(head, "members:manage", { campusId: "gk" })).toBe(false);
  });
  it("unit executive tag without a role has no access", () => {
    const exec = actorWith([], { tags: [{ key: "UNIT_EXECUTIVE", name: "Unit Executive", unitId: "unit-a" }] });
    expect(can(exec, "units:manage", { unitId: "unit-a" })).toBe(false);
  });
});

describe("family scoping", () => {
  it("family head manages only their family", () => {
    const head = actorWith([familyHeadA]);
    expect(can(head, "families:manage", { familyId: "family-a" })).toBe(true);
    expect(can(head, "families:manage", { familyId: "family-b" })).toBe(false);
  });
  it("family head can read a member in their own family but not another family", () => {
    const head = actorWith([familyHeadA]);
    expect(canReadMember(head, { campusId: "gk", gender: "FEMALE", familyIds: ["family-a"] })).toBe(true);
    expect(canReadMember(head, { campusId: "gk", gender: "FEMALE", familyIds: ["family-b"] })).toBe(false);
  });
  it("family head cannot manage unit records", () => {
    expect(can(actorWith([familyHeadA]), "units:manage", { unitId: "unit-a" })).toBe(false);
  });
});

describe("gender cord restrictions", () => {
  it("Brothers Cord reads and manages brothers only", () => {
    const cord = actorWith([brothersCord]);
    expect(canReadMember(cord, { campusId: "gk", gender: "MALE" })).toBe(true);
    expect(canManageMember(cord, { campusId: "gk", gender: "MALE" })).toBe(true);
    expect(canReadMember(cord, { campusId: "gk", gender: "FEMALE" })).toBe(false);
    expect(canManageMember(cord, { campusId: "gk", gender: "FEMALE" })).toBe(false);
  });
  it("Sisters and Welfare Cord reads and manages sisters only", () => {
    const cord = actorWith([sistersCord]);
    expect(canReadMember(cord, { campusId: "gk", gender: "FEMALE" })).toBe(true);
    expect(canManageMember(cord, { campusId: "gk", gender: "FEMALE" })).toBe(true);
    expect(canReadMember(cord, { campusId: "gk", gender: "MALE" })).toBe(false);
    expect(canManageMember(cord, { campusId: "gk", gender: "MALE" })).toBe(false);
  });
  it("cords remain campus-scoped", () => {
    expect(canReadMember(actorWith([brothersCord]), { campusId: "bosso", gender: "MALE" })).toBe(false);
  });
});

describe("general administration boundaries", () => {
  it("Financial Secretary has read-only access", () => {
    const fin = actorWith([gkFinancialSecretary]);
    expect(can(fin, "members:read", { campusId: "gk" })).toBe(true);
    expect(can(fin, "members:manage", { campusId: "gk" })).toBe(false);
    expect(can(fin, "programs:manage", { campusId: "gk" })).toBe(false);
    expect(can(fin, "announcements:manage", { campusId: "gk" })).toBe(false);
  });
  it("a profile tag alone never grants access", () => {
    const tagged = actorWith([], { tags: [{ key: "PRESIDENT", name: "President", campusId: "gk" }] });
    expect(can(tagged, "members:manage", { campusId: "gk" })).toBe(false);
  });
  it("Super Administrator is system-scoped", () => {
    const sa = actorWith([superAdmin]);
    expect(can(sa, "system:manage")).toBe(true);
    expect(can(sa, "members:read", { campusId: "bosso" })).toBe(true);
  });
});

describe("account status gates", () => {
  it("graduated accounts lose member and administrative access", () => {
    expect(can(actorWith([gkPresident], { status: "GRADUATED" }), "members:read", { campusId: "gk" })).toBe(false);
  });
  it("suspended accounts lose access", () => {
    expect(can(actorWith([bossoPresident], { status: "SUSPENDED" }), "members:read", { campusId: "bosso" })).toBe(false);
  });
});

describe("dual designations", () => {
  it("500L Family Head holds FAMILY_HEAD and FYB_CORD on one person", () => {
    const designations = designationsForFamilyHead("500");
    expect(designations).toContain("FAMILY_HEAD");
    expect(designations).toContain("FYB_CORD");
  });
  it("non-500L Family Head does not hold FYB_CORD", () => {
    expect(designationsForFamilyHead("400")).toContain("FAMILY_HEAD");
    expect(designationsForFamilyHead("400")).not.toContain("FYB_CORD");
  });
  it("Sisters and Welfare Cord holds both designations", () => {
    const designations = designationsForPosition("SISTERS_WELFARE_CORD");
    expect(designations).toContain("SISTERS_CORD");
    expect(designations).toContain("WELFARE_CORD");
  });
});

describe("administrative navigation scope", () => {
  it("general member does not get admin access from the MEMBER assignment", () => {
    const member: RoleAssignmentLike = {
      roleId: "r-member",
      roleKey: "MEMBER",
      scopeType: "CAMPUS",
      campusId: "gk",
      permissions: [],
    };
    expect(hasAdminAccess(actorWith([member]))).toBe(false);
    expect(campusIdsFor(actorWith([member]), ["members:read"])).toEqual([]);
  });

  it("unit and family heads get admin access without campus-wide scope", () => {
    expect(hasAdminAccess(actorWith([unitHeadA]))).toBe(true);
    expect(campusIdsFor(actorWith([unitHeadA]), ["members:read"])).toEqual([]);
    expect(unitIdsFor(actorWith([unitHeadA]), ["units:manage"])).toEqual(["unit-a"]);
    expect(familyIdsFor(actorWith([familyHeadA]), ["families:manage"])).toEqual(["family-a"]);
  });

  it("campus administrators only receive campus ids for permissions they hold", () => {
    expect(campusIdsFor(actorWith([gkPresident]), ["members:read"])).toEqual(["gk"]);
    expect(campusIdsFor(actorWith([gkPresident]), ["attendance:manage"])).toEqual([]);
  });
});
