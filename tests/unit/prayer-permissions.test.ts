import { describe, expect, it } from "vitest";
import { DEFAULT_ROLE_PERMISSIONS } from "@/lib/rbac/permissions";

describe("prayer request role permissions", () => {
  it("grants campus prayer management to President, Vice President and General Secretary", () => {
    for (const role of ["CAMPUS_PRESIDENT", "CAMPUS_VICE_PRESIDENT", "CAMPUS_GENERAL_SECRETARY"] as const) {
      expect(DEFAULT_ROLE_PERMISSIONS[role]).toContain("prayer:manage");
    }
  });

  it("does not grant prayer management to AGS or ordinary council roles", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.CAMPUS_AGS).not.toContain("prayer:manage");
    expect(DEFAULT_ROLE_PERMISSIONS.CAMPUS_FINANCIAL_SECRETARY).not.toContain("prayer:manage");
    expect(DEFAULT_ROLE_PERMISSIONS.CAMPUS_TREASURER).not.toContain("prayer:manage");
    expect(DEFAULT_ROLE_PERMISSIONS.CAMPUS_BROTHERS_CORD).not.toContain("prayer:manage");
    expect(DEFAULT_ROLE_PERMISSIONS.CAMPUS_SISTERS_WELFARE_CORD).not.toContain("prayer:manage");
    expect(DEFAULT_ROLE_PERMISSIONS.FAMILY_HEAD).not.toContain("prayer:manage");
  });

  it("gives Unit Heads the permission at unit scope only", () => {
    expect(DEFAULT_ROLE_PERMISSIONS.UNIT_HEAD).toContain("prayer:manage");
    expect(DEFAULT_ROLE_PERMISSIONS.UNIT_HEAD).not.toContain("members:manage");
    expect(DEFAULT_ROLE_PERMISSIONS.UNIT_HEAD).not.toContain("families:manage");
    expect(DEFAULT_ROLE_PERMISSIONS.UNIT_HEAD).not.toContain("system:manage");
  });
});
