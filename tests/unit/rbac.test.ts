import { describe, expect, it } from "vitest";
import { can, canVerifyStudents, type Actor } from "@/lib/rbac/authorize";
import type { RoleAssignmentLike } from "@/lib/rbac/permissions";

function actorWith(status: Actor["status"], assignments: RoleAssignmentLike[]): Actor {
  return { id: "u1", status, assignments };
}

const gkMember: RoleAssignmentLike = { roleId: "r1", roleKey: "VERIFIED_MEMBER", scopeType: "CAMPUS", campusId: "gk", permissions: ["verification:request"] };
const gkFollowup: RoleAssignmentLike = { roleId: "r2", roleKey: "CAMPUS_FOLLOWUP_SEC", scopeType: "CAMPUS", campusId: "gk", permissions: ["verification:decide", "members:read"] };
const bossoPresident: RoleAssignmentLike = { roleId: "r3", roleKey: "CAMPUS_PRESIDENT", scopeType: "CAMPUS", campusId: "bosso", permissions: ["verification:decide", "members:read", "members:read.contact"] };
const unitHeadA: RoleAssignmentLike = { roleId: "r4", roleKey: "UNIT_HEAD", scopeType: "UNIT", unitId: "unit-a", permissions: ["units:manage", "units:membership.decide", "attendance:manage", "attendance:mark"] };
const unitExecAAttendance: RoleAssignmentLike = { roleId: "r5", roleKey: "UNIT_EXEC", scopeType: "UNIT", unitId: "unit-a", permissions: ["attendance:mark"] };
const centralExec: RoleAssignmentLike = { roleId: "r6", roleKey: "CENTRAL_EXEC", scopeType: "SYSTEM", permissions: ["verification:decide", "members:read", "audit:read"] };
const superAdmin: RoleAssignmentLike = { roleId: "r7", roleKey: "SUPER_ADMIN", scopeType: "SYSTEM", permissions: ["system:manage", "verification:decide"] };

describe("campus isolation (spec 5.1, tests 1-2)", () => {
  const gk = actorWith("VERIFIED", [gkMember]);
  it("GK member cannot access restricted Bosso records", () => {
    expect(can(gk, "members:read", { campusId: "bosso" })).toBe(false);
  });
  it("Bosso member cannot access restricted GK records", () => {
    const bosso = actorWith("VERIFIED", [bossoPresident]);
    expect(can(bosso, "members:read.contact", { campusId: "gk" })).toBe(false);
  });
});

describe("status gates (tests 3-5)", () => {
  it("public visitor (no actor) cannot access member data", () => {
    expect(can(null, "members:read", { campusId: "gk" })).toBe(false);
  });
  it("pending user cannot access verified-member features", () => {
    expect(can(actorWith("PENDING_VERIFICATION", [gkMember]), "verification:request")).toBe(false);
  });
  it("verified student can access permitted campus features", () => {
    expect(can(actorWith("VERIFIED", [gkMember]), "verification:request", { campusId: "gk" })).toBe(true);
  });
});

describe("unit scoping (tests 6, 8, 16)", () => {
  it("unit head cannot manage another unit", () => {
    const head = actorWith("VERIFIED", [unitHeadA]);
    expect(can(head, "units:manage", { unitId: "unit-a" })).toBe(true);
    expect(can(head, "units:manage", { unitId: "unit-b" })).toBe(false);
  });
  it("delegated unit executive can perform only assigned actions", () => {
    const exec = actorWith("VERIFIED", [unitExecAAttendance]);
    expect(can(exec, "attendance:mark", { unitId: "unit-a" })).toBe(true);
    expect(can(exec, "units:membership.decide", { unitId: "unit-a" })).toBe(false);
    expect(can(exec, "attendance:mark", { unitId: "unit-b" })).toBe(false);
  });
});

describe("central and super admin (tests 9-10)", () => {
  it("central role accesses both campuses according to permissions", () => {
    const c = actorWith("VERIFIED", [centralExec]);
    expect(can(c, "verification:decide", { campusId: "gk" })).toBe(true);
    expect(can(c, "verification:decide", { campusId: "bosso" })).toBe(true);
    expect(can(c, "system:manage")).toBe(false);
  });
  it("follow-up secretary verifies own campus but gains no unrelated permissions", () => {
    const f = actorWith("VERIFIED", [gkFollowup]);
    expect(canVerifyStudents(f, "gk")).toBe(true);
    expect(canVerifyStudents(f, "bosso")).toBe(false);
    expect(can(f, "programs:manage", { campusId: "gk" })).toBe(false);
    expect(can(f, "members:read.contact", { campusId: "gk" })).toBe(false);
  });
  it("unit and family heads cannot verify general student status (spec 6.4)", () => {
    const head = actorWith("VERIFIED", [unitHeadA]);
    expect(canVerifyStudents(head, "gk")).toBe(false);
  });
  it("super admin has system-wide technical authority", () => {
    const s = actorWith("VERIFIED", [superAdmin]);
    expect(can(s, "system:manage")).toBe(true);
    expect(can(s, "verification:decide", { campusId: "bosso" })).toBe(true);
  });
});

describe("status transitions", () => {
  it("graduated users lose student-only access (test 19)", () => {
    expect(can(actorWith("GRADUATED", [gkMember]), "verification:request")).toBe(false);
  });
  it("suspended users lose access", () => {
    expect(can(actorWith("SUSPENDED", [bossoPresident]), "verification:decide", { campusId: "bosso" })).toBe(false);
  });
});
