import { describe, expect, it } from "vitest";
import { isSuperAdminGlobalPath } from "@/lib/super-admin/context-routes";

describe("super administrator context routes", () => {
  it("treats control centre and System routes as system-wide", () => {
    expect(isSuperAdminGlobalPath("/super-admin")).toBe(true);
    expect(isSuperAdminGlobalPath("/super-admin/")).toBe(true);
    expect(isSuperAdminGlobalPath("/super-admin/system")).toBe(true);
    expect(isSuperAdminGlobalPath("/super-admin/system/storage")).toBe(true);
    expect(isSuperAdminGlobalPath("/super-admin/system/roles/extra")).toBe(true);
    expect(isSuperAdminGlobalPath("/super-admin/audit")).toBe(true);
    expect(isSuperAdminGlobalPath("/super-admin/reports")).toBe(true);
    expect(isSuperAdminGlobalPath("/super-admin/account-deletion-requests")).toBe(true);
    expect(isSuperAdminGlobalPath("/super-admin/deleted-accounts")).toBe(true);
  });

  it("keeps campus and membership sections campus-aware", () => {
    expect(isSuperAdminGlobalPath("/super-admin/campuses/gk/system/roles")).toBe(false);
    expect(isSuperAdminGlobalPath("/super-admin/campuses/bosso")).toBe(false);
    expect(isSuperAdminGlobalPath("/super-admin/members")).toBe(false);
    expect(isSuperAdminGlobalPath("/super-admin/families")).toBe(false);
    expect(isSuperAdminGlobalPath("/super-admin/programs")).toBe(false);
    expect(isSuperAdminGlobalPath("/super-admin/systematic")).toBe(false);
  });
});
