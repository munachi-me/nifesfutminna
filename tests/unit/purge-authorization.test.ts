import { describe, expect, it, vi } from "vitest";
import { canPurge, type Actor } from "@/lib/rbac/authorize";
import type { RoleAssignmentLike } from "@/lib/rbac/permissions";

vi.mock("@/lib/db/client", () => ({ prisma: {} }));
vi.mock("@/modules/audit/audit.service", () => ({ recordAudit: vi.fn() }));
vi.mock("@/modules/files/asset-cleanup.service", () => ({
  findAssetsForMemberCleanup: vi.fn(),
  processAssetDeletionJobs: vi.fn(),
  queueAssetDeletionJobs: vi.fn(),
}));

import {
  deleteAnnouncement,
  deleteDcgGroup,
  deleteFamily,
  deleteMemberPermanently,
  deleteProgram,
  deleteUnit,
} from "@/modules/system/purge.service";

function actor(assignments: RoleAssignmentLike[], overrides: Partial<Actor> = {}): Actor {
  return { id: "user-1", status: "ACTIVE", campusId: "gk", assignments, ...overrides };
}

const unitHead: RoleAssignmentLike = {
  roleId: "role-unit",
  roleKey: "UNIT_HEAD",
  scopeType: "UNIT",
  unitId: "unit-1",
  campusId: "gk",
  permissions: ["units:manage", "announcements:manage", "programs:manage"],
};

const president: RoleAssignmentLike = {
  roleId: "role-president",
  roleKey: "CAMPUS_PRESIDENT",
  scopeType: "CAMPUS",
  campusId: "gk",
  permissions: ["members:manage", "members:read", "units:manage", "families:manage", "announcements:manage", "programs:manage"],
};

const systemManager: RoleAssignmentLike = {
  roleId: "role-system",
  roleKey: "SUPER_ADMIN",
  scopeType: "SYSTEM",
  permissions: ["system:manage"],
};

describe("permanent deletion authorization", () => {
  it("reserves permanent deletion for the Super Administrator", () => {
    expect(canPurge(actor([systemManager]))).toBe(true);
    expect(canPurge(actor([], { isSuperAdmin: true }))).toBe(true);
    expect(canPurge(actor([unitHead]))).toBe(false);
    expect(canPurge(actor([president]))).toBe(false);
    expect(canPurge(actor([systemManager], { status: "SUSPENDED" }))).toBe(false);
    expect(canPurge(null)).toBe(false);
  });

  it("rejects scoped administrators before any destructive service call", async () => {
    const scopedAdmin = actor([unitHead]);
    await expect(deleteDcgGroup(scopedAdmin, "dcg-1", "cleanup")).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
    await expect(deleteUnit(scopedAdmin, "unit-1", "cleanup")).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
    await expect(deleteFamily(scopedAdmin, "family-1", "cleanup")).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
    await expect(deleteAnnouncement(scopedAdmin, "announcement-1", "cleanup")).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
    await expect(deleteProgram(scopedAdmin, "program-1", "cleanup")).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
    await expect(deleteMemberPermanently(scopedAdmin, "member-1", "cleanup")).resolves.toEqual({ ok: false, reason: "FORBIDDEN" });
  });

  it("prevents a database administrator from deleting their own account", async () => {
    const systemUser = actor([systemManager], { id: "same-user" });
    await expect(deleteMemberPermanently(systemUser, "same-user", "cleanup")).resolves.toEqual({
      ok: false,
      reason: "SELF_DELETE_FORBIDDEN",
    });
  });
});
