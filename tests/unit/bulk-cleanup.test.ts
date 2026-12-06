import { describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/rbac/authorize";
import type { RoleAssignmentLike } from "@/lib/rbac/permissions";

vi.mock("@/lib/db/client", () => ({ prisma: {} }));
vi.mock("@/modules/audit/audit.service", () => ({ recordAudit: vi.fn() }));
vi.mock("@/modules/files/asset-cleanup.service", () => ({
  isPersonalAsset: vi.fn(() => true),
  processAssetDeletionJobs: vi.fn(),
  queueAssetDeletionJobs: vi.fn(),
}));

import {
  BULK_CLEANUP_CONFIRMATION,
  BULK_CLEANUP_DATASETS,
  parseBulkCleanupFilters,
  performBulkCleanup,
} from "@/modules/system/bulk-cleanup.service";

const scopedAdmin: Actor = {
  id: "unit-head-1",
  status: "ACTIVE",
  assignments: [
    {
      roleId: "role-unit",
      roleKey: "UNIT_HEAD",
      scopeType: "UNIT",
      unitId: "unit-1",
      campusId: "campus-1",
      permissions: ["units:manage", "programs:manage", "announcements:manage"],
    } satisfies RoleAssignmentLike,
  ],
};

const superAdmin: Actor = {
  id: "super_admin",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [],
};

describe("bulk cleanup filters", () => {
  it("normalises campus keys and accepts an empty filter set", () => {
    expect(parseBulkCleanupFilters({ campusKey: " gk " })).toEqual({
      ok: true,
      filters: { campusKey: "GK", campusId: null, from: null, to: null, auditIds: [] },
    });
    expect(parseBulkCleanupFilters({})).toEqual({
      ok: true,
      filters: { campusKey: null, campusId: null, from: null, to: null, auditIds: [] },
    });
  });

  it("normalises and de-duplicates selected audit IDs", () => {
    expect(parseBulkCleanupFilters({ auditIds: [" a ", "a", "", "b"] })).toEqual({
      ok: true,
      filters: { campusKey: null, campusId: null, from: null, to: null, auditIds: ["a", "b"] },
    });
  });

  it("rejects invalid dates and reversed ranges", () => {
    expect(parseBulkCleanupFilters({ from: "not-a-date" })).toEqual({ ok: false, reason: "INVALID_DATE" });
    expect(
      parseBulkCleanupFilters({
        from: "2026-12-02T10:00",
        to: "2026-12-01T10:00",
      }),
    ).toEqual({ ok: false, reason: "INVALID_RANGE" });
  });

  it("lists every supported destructive dataset", () => {
    expect(BULK_CLEANUP_DATASETS).toEqual([
      "users",
      "sessions",
      "auditLogs",
      "dcgGroups",
      "announcements",
      "programs",
      "notifications",
      "email",
      "files",
    ]);
    expect(BULK_CLEANUP_CONFIRMATION).toBe("DELETE SELECTED DATA");
  });
});

describe("bulk cleanup authorization and confirmation", () => {
  const base = {
    datasets: ["announcements"],
    filters: { campusKey: "GK" },
    reason: "Clear test announcements",
    confirmation: BULK_CLEANUP_CONFIRMATION,
  } as const;

  it("rejects a scoped administrator before any database work", async () => {
    await expect(performBulkCleanup(scopedAdmin, { ...base })).resolves.toEqual({
      ok: false,
      reason: "FORBIDDEN",
    });
  });

  it("rejects an empty data set selection", async () => {
    await expect(performBulkCleanup(superAdmin, { ...base, datasets: [] })).resolves.toEqual({
      ok: false,
      reason: "NO_DATASETS",
    });
  });

  it("requires a reason", async () => {
    await expect(performBulkCleanup(superAdmin, { ...base, reason: "   " })).resolves.toEqual({
      ok: false,
      reason: "REASON_REQUIRED",
    });
  });

  it("requires the exact confirmation phrase", async () => {
    await expect(performBulkCleanup(superAdmin, { ...base, confirmation: "DELETE" })).resolves.toEqual({
      ok: false,
      reason: "CONFIRMATION_REQUIRED",
    });
  });
});
