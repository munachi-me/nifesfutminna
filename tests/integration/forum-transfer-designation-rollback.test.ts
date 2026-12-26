import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("@/modules/tags/designation.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/modules/tags/designation.service")>();
  return {
    ...actual,
    syncFamilyHeadTags: async () => {
      throw new Error("QA_DESIGNATION_FAILURE");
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
  id: "forum-designation-rollback-super",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [{
    roleId: "qa-forum-designation-rollback",
    roleKey: "SUPER_ADMIN",
    scopeType: "SYSTEM",
    permissions: ["members:manage", "families:reassign"] as PermissionKey[],
  }],
};

suite("forum transfer designation rollback", () => {
  afterEach(async () => {
    while (scenarios.length) {
      const created = scenarios.pop();
      if (created) await cleanupForumScenario(created);
    }
  });

  it("rolls back forum and member levels when family-head tag sync fails", async () => {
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
    expect(await prisma.auditLog.count({ where: { entityId: created.campusId, reason: created.token } })).toBe(0);
    expect(await prisma.userTag.count({ where: { userId: created.headId } })).toBe(0);
  });
});
