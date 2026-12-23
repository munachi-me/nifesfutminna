import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();

describe("account menu", () => {
  it("shows only the display name and username", () => {
    const source = readFileSync(join(root, "src/components/dashboard/DashboardShell.tsx"), "utf8");
    const start = source.indexOf('className="app-account-menu');
    const menu = source.slice(start, source.indexOf("showProfileLinks", start));
    expect(menu).toContain("{user.name}");
    expect(menu).toContain("@{user.username}");
    expect(menu).not.toContain("user.email");
  });

  it("supplies a username to the admin and Super Admin shells", () => {
    const admin = readFileSync(join(root, "src/app/admin/(protected)/layout.tsx"), "utf8");
    const superAdmin = readFileSync(join(root, "src/app/super-admin/(protected)/layout.tsx"), "utf8");
    expect(admin).toContain("username: session.user.username");
    expect(superAdmin).toContain("username: superAdminUsername");
  });
});
