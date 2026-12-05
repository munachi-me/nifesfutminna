import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import { PERMISSIONS } from "@/lib/rbac/permissions";
import { createDcgGroup } from "@/modules/dcg/dcg.service";
import { createProgram } from "@/modules/programs/programs.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

const superActor: Actor = {
  id: "super_admin",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [
    {
      roleId: "env-super-admin",
      roleKey: "SUPER_ADMIN",
      scopeType: "SYSTEM",
      permissions: [...PERMISSIONS],
    },
  ],
};

suite("environment Super Administrator writes", () => {
  let campusId = "";
  let dcgGroupId = "";
  let programId = "";

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
  });

  afterAll(async () => {
    if (programId) await prisma.program.deleteMany({ where: { id: programId } });
    if (dcgGroupId) await prisma.dcgGroup.deleteMany({ where: { id: dcgGroupId } });
    await prisma.auditLog.deleteMany({
      where: { entityId: { in: [programId, dcgGroupId].filter(Boolean) } },
    });
  });

  it("attributes a DCG audit entry to the system actor without a User FK", async () => {
    const result = await createDcgGroup(superActor, { campusId, name: `Super QA ${suffix}` });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    dcgGroupId = result.groupId;

    const audit = await prisma.auditLog.findFirst({
      where: { action: "dcg.group.create", entityId: dcgGroupId },
    });
    expect(audit).toMatchObject({ actorId: null, actorType: "SYSTEM", actorLabel: "super_admin" });
  });

  it("creates a program with a null creator and a system audit entry", async () => {
    const result = await createProgram(superActor, {
      title: `Super QA Program ${suffix}`,
      scope: "CAMPUS",
      campusId,
      startsAt: new Date(Date.now() + 60 * 60 * 1000),
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    programId = result.programId;

    const program = await prisma.program.findUniqueOrThrow({ where: { id: programId } });
    expect(program.createdById).toBeNull();

    const audit = await prisma.auditLog.findFirst({
      where: { action: "program.create", entityId: programId },
    });
    expect(audit).toMatchObject({ actorId: null, actorType: "SYSTEM", actorLabel: "super_admin" });
  });
});
