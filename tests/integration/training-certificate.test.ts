import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import {
  canDownloadCompletion,
  findCompletionByCode,
  issueTrainingCompletion,
  listMemberCompletions,
} from "@/modules/training/training.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const superActor: Actor = {
  id: "super_admin",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [{ roleId: "env-super-admin", roleKey: "SUPER_ADMIN", scopeType: "SYSTEM", permissions: [...PERMISSIONS] }],
};

suite("training certificates", () => {
  let userId = "";
  let completionId = "";
  let certificateCode = "";

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    const user = await prisma.user.create({
      data: {
        name: `QA Certificate Member ${suffix}`,
        email: `qa-certificate-${suffix}@example.com`,
        campusId: campus.id,
        status: "ACTIVE",
        emailVerified: true,
      },
    });
    userId = user.id;
  });

  afterAll(async () => {
    await prisma.trainingCompletion.deleteMany({ where: { id: completionId } });
    await prisma.auditLog.deleteMany({ where: { entityType: "TrainingCompletion", entityId: completionId } });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("issues a verifiable completion for a member", async () => {
    const result = await issueTrainingCompletion(superActor, {
      userId,
      title: `Discipleship Training ${suffix}`,
      completedAt: new Date("2026-12-01T12:00:00Z"),
      notes: "Completed the full track.",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    completionId = result.completionId;
    certificateCode = result.certificateCode;

    const completion = await findCompletionByCode(certificateCode);
    expect(completion?.user.name).toContain("QA Certificate Member");
    expect(completion?.title).toContain("Discipleship Training");

    const member = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { campusId: true } });
    const owner: Actor = { id: userId, status: "ACTIVE", assignments: [] };
    const other: Actor = { id: "other", status: "ACTIVE", assignments: [] };
    expect(await canDownloadCompletion(owner, { userId, user: { campusId: member.campusId } })).toBe(true);
    expect(await canDownloadCompletion(other, { userId, user: { campusId: member.campusId } })).toBe(false);
    expect(await listMemberCompletions(userId)).toHaveLength(1);
  });
});
