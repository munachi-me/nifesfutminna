import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/audit/audit.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/audit/audit.service")>();
  return {
    ...actual,
    recordAudit: async () => {
      throw new Error("QA_AUDIT_FAILURE");
    },
  };
});

import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import { promoteForums } from "@/modules/membership/forum.service";
import { cleanupForumScenario, createForumScenario, type ForumScenario } from "./forum-fixtures";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const scenarios: ForumScenario[] = [];
const superActor: Actor = {
  id: "forum-audit-rollback-super",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [{
    roleId: "qa-forum-audit-rollback",
    roleKey: "SUPER_ADMIN",
    scopeType: "SYSTEM",
    permissions: ["members:manage", "families:reassign"] as PermissionKey[],
  }],
};

suite("forum transfer audit rollback", () => {
  afterEach(async () => {
    while (scenarios.length) {
      const created = scenarios.pop();
      if (created) await cleanupForumScenario(created);
    }
  });

  it("rolls back forum, member levels and designations when the audit write fails", async () => {
    const created = await createForumScenario({ level: "400" });
    scenarios.push(created);

    const result = await promoteForums(superActor, {
      campusKey: "GK",
      familyId: created.familyId,
      fromLevel: "400",
      toLevel: "500",
      reason: created.token,
      confirmation: "PROMOTE FORUM",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.reason).toBe("TRANSACTION_FAILED");
    expect((await prisma.campusFamily.findUniqueOrThrow({ where: { id: created.familyId } })).academicLevel).toBe("400");
    expect((await prisma.user.findUniqueOrThrow({ where: { id: created.headId } })).academicLevel).toBe("400");
    expect(await prisma.userTag.count({ where: { userId: created.headId } })).toBe(0);
  });
});
