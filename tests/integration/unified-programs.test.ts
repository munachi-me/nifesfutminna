import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import { createProgram, isEligibleForAttendance } from "@/modules/programs/programs.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("unified programs and cross-campus attendance", () => {
  let programId = "";
  let gkUserId = "";
  let bossoUserId = "";
  let gkCampusId = "";
  let bossoCampusId = "";

  const actor: Actor = {
    id: "qa-system-actor",
    status: "ACTIVE",
    assignments: [{
      roleId: "qa-system-role",
      roleKey: "SUPER_ADMIN",
      scopeType: "SYSTEM",
      permissions: ["programs:manage", "system:manage"] as PermissionKey[],
    }],
    isSuperAdmin: true,
  };

  beforeAll(async () => {
    const [gk, bosso] = await Promise.all([
      prisma.campus.findUniqueOrThrow({ where: { key: "GK" } }),
      prisma.campus.findUniqueOrThrow({ where: { key: "BOSSO" } }),
    ]);
    gkCampusId = gk.id;
    bossoCampusId = bosso.id;
    const [gkUser, bossoUser] = await Promise.all([
      prisma.user.create({ data: { name: `QA Unified GK ${suffix}`, email: `qa-unified-gk-${suffix}@example.com`, campusId: gk.id, status: "ACTIVE" } }),
      prisma.user.create({ data: { name: `QA Unified Bosso ${suffix}`, email: `qa-unified-bosso-${suffix}@example.com`, campusId: bosso.id, status: "ACTIVE" } }),
    ]);
    gkUserId = gkUser.id;
    bossoUserId = bossoUser.id;

    const start = new Date(Date.now() + 86_400_000);
    const result = await createProgram(actor, {
      title: `QA Unified Program ${suffix}`,
      scope: "BOTH_CAMPUSES",
      sessions: [
        { campusKey: "GK", title: "GK session", startsAt: start },
        { campusKey: "BOSSO", title: "Bosso session", startsAt: new Date(start.getTime() + 3_600_000) },
      ],
    });
    if (!result.ok) throw new Error(`Program creation failed: ${result.reason}`);
    programId = result.programId;
  });

  afterAll(async () => {
    if (programId) {
      await prisma.programSession.deleteMany({ where: { programId } });
      await prisma.program.deleteMany({ where: { id: programId } });
    }
    if (gkUserId || bossoUserId) {
      await prisma.user.deleteMany({ where: { id: { in: [gkUserId, bossoUserId].filter(Boolean) } } });
    }
  });

  it("creates one program with a session per campus", async () => {
    const program = await prisma.program.findUniqueOrThrow({
      where: { id: programId },
      include: { sessions: true },
    });
    expect(program.scope).toBe("BOTH_CAMPUSES");
    expect(program.campusId).toBeNull();
    expect(program.sessions).toHaveLength(2);
    expect(new Set(program.sessions.map((session) => session.campusId))).toEqual(new Set([gkCampusId, bossoCampusId]));
  });

  it("allows eligible members from either campus to attend", async () => {
    const program = await prisma.program.findUniqueOrThrow({ where: { id: programId } });
    expect(await isEligibleForAttendance(gkUserId, program)).toBe(true);
    expect(await isEligibleForAttendance(bossoUserId, program)).toBe(true);
  });
});
