import { describe, expect, it } from "vitest";
import {
  adminCampusPath,
  adminCampusSectionPath,
  campusKeyFromWorkspaceBase,
  campusUrlKey,
  publicCampusPath,
  superAdminCampusPath,
} from "@/lib/routes";

describe("canonical campus routes", () => {
  it("lowercases campus keys", () => {
    expect(campusUrlKey(" GK ")).toBe("gk");
    expect(publicCampusPath("GK")).toBe("/campuses/gk");
    expect(adminCampusPath("BOSSO", "services")).toBe("/admin/campuses/bosso/services");
    expect(superAdminCampusPath("GK", "/prayer-requests")).toBe("/super-admin/campuses/gk/prayer-requests");
  });

  it("reads only canonical admin and super admin workspace bases", () => {
    expect(campusKeyFromWorkspaceBase("/admin/campuses/gk/services")).toBe("gk");
    expect(campusKeyFromWorkspaceBase("/super-admin/campuses/bosso")).toBe("bosso");
    expect(campusKeyFromWorkspaceBase("/admin/campus/gk")).toBeNull();
    expect(campusKeyFromWorkspaceBase("/campuses/gk")).toBeNull();
    expect(campusKeyFromWorkspaceBase(null)).toBeNull();
  });

  it("keeps campus section links inside the active workspace", () => {
    expect(adminCampusSectionPath({ workspaceBase: "/admin/campuses/gk" }, "gk", "services")).toBe(
      "/admin/campuses/gk/services",
    );
    expect(adminCampusSectionPath({ workspaceBase: "/super-admin/campuses/bosso" }, "bosso", "prayer-requests")).toBe(
      "/super-admin/campuses/bosso/prayer-requests",
    );
    expect(adminCampusSectionPath({ workspaceBase: "/admin" }, "gk", "services")).toBe("/admin/campuses/gk/services");
    expect(adminCampusSectionPath({ isSuperAdmin: true }, "bosso", "services")).toBe(
      "/super-admin/campuses/bosso/services",
    );
  });
});
