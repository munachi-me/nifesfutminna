import { describe, expect, it } from "vitest";
import { safeWorkspacePath, workspacePath } from "@/lib/workspace-path";

describe("workspace action destinations", () => {
  it("keeps Super Admin actions inside the Super Admin workspace", () => {
    expect(workspacePath({ isSuperAdmin: true, workspaceBase: "/super-admin" }, "/admin/members?q=ada")).toBe(
      "/super-admin/members?q=ada",
    );
    expect(workspacePath({ isSuperAdmin: true, workspaceBase: "/super-admin" }, "/admin")).toBe("/super-admin");
    expect(workspacePath({ isSuperAdmin: true, workspaceBase: "/super-admin" }, "/admin/campuses/bosso/units")).toBe(
      "/super-admin/campuses/bosso/units",
    );
  });

  it("keeps a Super Admin campus workspace on the selected campus", () => {
    const actor = { isSuperAdmin: true, workspaceBase: "/super-admin/campuses/gk", campusKey: "GK" as const };
    expect(workspacePath(actor, "/admin/members")).toBe("/super-admin/campuses/gk/members");
    expect(workspacePath(actor, "/admin/units/unit-1?updated=1")).toBe(
      "/super-admin/campuses/gk/units/unit-1?updated=1",
    );
    expect(workspacePath(actor, "/super-admin/campuses/bosso/programs")).toBe(
      "/super-admin/campuses/bosso/programs",
    );
  });

  it("leaves system-wide Super Admin sections global", () => {
    const actor = { isSuperAdmin: true, workspaceBase: "/super-admin/campuses/gk", campusKey: "GK" as const };
    expect(workspacePath(actor, "/admin/system/roles")).toBe("/super-admin/system/roles");
    expect(workspacePath(actor, "/super-admin/audit")).toBe("/super-admin/audit");
  });

  it("preserves ordinary admin workspace routing", () => {
    expect(workspacePath({ isSuperAdmin: false, workspaceBase: "/admin" }, "/admin/members")).toBe("/admin/members");
    expect(workspacePath({ isSuperAdmin: false, campusKey: "GK" }, "/admin/attendance/session-1?marked=1")).toBe(
      "/admin/campuses/gk/attendance/session-1?marked=1",
    );
    expect(workspacePath({ isSuperAdmin: false, workspaceBase: "/admin/campuses/gk" }, "/admin/members")).toBe(
      "/admin/campuses/gk/members",
    );
    expect(workspacePath({ isSuperAdmin: false, workspaceBase: "/admin/campuses/gk" }, "/admin")).toBe(
      "/admin/campuses/gk",
    );
  });

  it("never lets an ordinary admin action escape into Super Admin", () => {
    expect(workspacePath({ isSuperAdmin: false, workspaceBase: "/admin" }, "/super-admin/system/roles")).toBe("/admin");
  });

  it("accepts only internal workspace return paths", () => {
    expect(safeWorkspacePath("/admin/members?q=ada#top")).toBe("/admin/members?q=ada#top");
    expect(safeWorkspacePath("/super-admin/system/roles")).toBe("/super-admin/system/roles");
    expect(safeWorkspacePath("//evil.example/phish")).toBeNull();
    expect(safeWorkspacePath("https://evil.example/admin")).toBeNull();
    expect(safeWorkspacePath("/dashboard")).toBeNull();
    expect(safeWorkspacePath("/admin\\..\\super-admin")).toBeNull();
  });
});
