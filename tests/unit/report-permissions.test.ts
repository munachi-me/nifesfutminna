import { describe, expect, it, vi } from "vitest";
import type { Actor } from "@/lib/rbac/authorize";
import type { RoleAssignmentLike } from "@/lib/rbac/permissions";

vi.mock("@/lib/db/client", () => ({ prisma: {} }));
vi.mock("@/modules/members/member.service", () => ({ listMembers: vi.fn() }));
vi.mock("@/modules/announcements/announcement.service", () => ({ listAnnouncementsForAdmin: vi.fn() }));
vi.mock("@/modules/attendance/attendance.service", () => ({ listSessionsForActor: vi.fn() }));

import { buildDataset } from "@/modules/reports/export-data.service";

function actor(overrides: Partial<Actor> = {}): Actor {
  return { id: "user-1", status: "ACTIVE", campusId: "gk", assignments: [], ...overrides };
}

const unitHead: RoleAssignmentLike = {
  roleId: "role-unit",
  roleKey: "UNIT_HEAD",
  scopeType: "UNIT",
  unitId: "unit-1",
  campusId: "gk",
  permissions: ["units:manage", "attendance:manage", "members:read"],
};

describe("report export authorization", () => {
  it("rejects members without member-read permissions", async () => {
    await expect(buildDataset(actor(), "members", {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects cleanup-job exports without system administration", async () => {
    await expect(buildDataset(actor({ assignments: [unitHead] }), "cleanup-jobs", {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects deleted-account exports without system administration", async () => {
    await expect(buildDataset(actor({ assignments: [unitHead] }), "deleted-members", {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects email delivery exports without system administration", async () => {
    await expect(buildDataset(actor({ assignments: [unitHead] }), "emails", {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects audit exports without audit-read or system administration", async () => {
    await expect(buildDataset(actor({ assignments: [unitHead] }), "audit", {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });

  it("rejects leadership exports for a unit-only administrator", async () => {
    await expect(buildDataset(actor({ assignments: [unitHead] }), "leadership", {})).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
