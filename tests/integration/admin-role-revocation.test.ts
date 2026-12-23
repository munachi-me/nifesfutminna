import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { revokeRole } from "@/modules/system/system.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

function superActor(): Actor {
  return { id: "super_admin", status: "ACTIVE", isSuperAdmin: true, assignments: [] };
}

suite("admin assignment deletion", () => {
  let userId = "";
  let assignmentId = "";
  let campusId = "";

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    const role = await prisma.role.findUniqueOrThrow({ where: { key: "CAMPUS_AGS" } });
    campusId = campus.id;
    const user = await prisma.user.create({
      data: { name: `QA Revoke ${suffix}`, email: `qa-revoke-${suffix}@example.com`, campusId, status: "ACTIVE" },
    });
    userId = user.id;
    const assignment = await prisma.roleAssignment.create({
      data: { userId, roleId: role.id, scopeType: "CAMPUS", campusId },
    });
    assignmentId = assignment.id;
  });

  afterAll(async () => {
    if (assignmentId) await prisma.roleAssignment.deleteMany({ where: { id: assignmentId } });
    if (userId) await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("ends the assignment, keeps the member account and rejects a stale second delete", async () => {
    const first = await revokeRole(superActor(), assignmentId, "Test deletion");
    expect(first.ok).toBe(true);

    const assignment = await prisma.roleAssignment.findUniqueOrThrow({ where: { id: assignmentId } });
    expect(assignment.effectiveUntil).not.toBeNull();
    expect(await prisma.user.findUnique({ where: { id: userId } })).not.toBeNull();

    const second = await revokeRole(superActor(), assignmentId, "Duplicate submission");
    expect(second).toEqual({ ok: false, reason: "ALREADY_REVOKED" });
  });
});
