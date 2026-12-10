import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import type { Actor } from "@/lib/rbac/authorize";
import type { PermissionKey } from "@/lib/rbac/permissions";
import { checkInByToken, closeSession, markManually, openSession } from "@/modules/attendance/attendance.service";
import { parseDateTimeInput } from "@/lib/datetime";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const checkInTime = new Date("2030-01-01T10:30:00.000Z");

suite("attendance window uses West Africa Time", () => {
  let campusId = "";
  let programId = "";
  let sessionId = "";
  let token = "";
  let memberId = "";
  let earlyMemberId = "";
  let manualMemberIds: string[] = [];
  let manualSessionId = "";
  let manualProgramId = "";
  let cancelledProgramId = "";
  let duplicateProgramId = "";
  let duplicateSessionId = "";
  let actor: Actor;

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const member = await prisma.user.create({
      data: {
        name: `QA Attendance Member ${suffix}`,
        email: `qa-attendance-${suffix}@example.com`,
        campusId: campus.id,
        academicLevel: "200",
        status: "ACTIVE",
      },
    });
    memberId = member.id;
    const earlyMember = await prisma.user.create({
      data: {
        name: `QA Early Attendance Member ${suffix}`,
        email: `qa-early-attendance-${suffix}@example.com`,
        campusId: campus.id,
        academicLevel: "200",
        status: "ACTIVE",
      },
    });
    earlyMemberId = earlyMember.id;
    const manualOne = await prisma.user.create({
      data: {
        name: `QA Manual Attendance One ${suffix}`,
        email: `qa-manual-one-${suffix}@example.com`,
        campusId: campus.id,
        academicLevel: "200",
        status: "ACTIVE",
      },
    });
    const manualTwo = await prisma.user.create({
      data: {
        name: `QA Manual Attendance Two ${suffix}`,
        email: `qa-manual-two-${suffix}@example.com`,
        campusId: campus.id,
        academicLevel: "200",
        status: "ACTIVE",
      },
    });
    manualMemberIds = [manualOne.id, manualTwo.id];
    actor = {
      id: "qa-super-admin",
      status: "ACTIVE",
      isSuperAdmin: true,
      assignments: [{
        roleId: "qa-super-role",
        roleKey: "SUPER_ADMIN",
        scopeType: "SYSTEM",
        permissions: ["attendance:manage", "attendance:mark", "attendance:correct"] as PermissionKey[],
      }],
    };
    const program = await prisma.program.create({
      data: {
        title: `QA WAT program ${suffix}`,
        scope: "CAMPUS",
        campusId,
        status: "SCHEDULED",
        startsAt: new Date("2030-01-01T09:00:00.000Z"),
        endsAt: new Date("2030-01-01T11:00:00.000Z"),
        createdById: memberId,
      },
    });
    programId = program.id;
    const opened = await openSession({
      actor,
      programId,
      windowStart: parseDateTimeInput("2030-01-01T10:00")!,
      windowEnd: parseDateTimeInput("2030-01-01T12:00")!,
    });
    if (!opened.ok) throw new Error(opened.reason);
    sessionId = opened.sessionId;
    token = opened.token;
  });

  afterAll(async () => {
    if (manualSessionId) await prisma.attendanceSession.deleteMany({ where: { id: manualSessionId } });
    if (manualProgramId) await prisma.program.deleteMany({ where: { id: manualProgramId } });
    if (duplicateSessionId) await prisma.attendanceSession.deleteMany({ where: { id: duplicateSessionId } });
    if (sessionId) await prisma.attendanceSession.deleteMany({ where: { id: sessionId } });
    if (cancelledProgramId) await prisma.program.deleteMany({ where: { id: cancelledProgramId } });
    if (duplicateProgramId) await prisma.program.deleteMany({ where: { id: duplicateProgramId } });
    if (programId) await prisma.program.deleteMany({ where: { id: programId } });
    if (memberId) await prisma.user.deleteMany({ where: { id: memberId } });
    if (earlyMemberId) await prisma.user.deleteMany({ where: { id: earlyMemberId } });
    if (manualMemberIds.length) await prisma.user.deleteMany({ where: { id: { in: manualMemberIds } } });
  });

  it("accepts a member during the WAT window and rejects duplicate check-in", async () => {
    const first = await checkInByToken({ actor: { id: memberId, status: "ACTIVE", campusId, assignments: [] }, token, now: checkInTime });
    expect(first).toMatchObject({ ok: true });
    const second = await checkInByToken({ actor: { id: memberId, status: "ACTIVE", campusId, assignments: [] }, token, now: checkInTime });
    expect(second).toEqual({ ok: false, reason: "DUPLICATE_CHECKIN" });
  });

  it("allows authorized manual marking after the check-in window and still rejects duplicates or closed sessions", async () => {
    const manualProgram = await prisma.program.create({
      data: {
        title: `QA manual attendance program ${suffix}`,
        scope: "CAMPUS",
        campusId,
        status: "SCHEDULED",
        startsAt: new Date("2029-12-31T09:00:00.000Z"),
        endsAt: new Date("2029-12-31T11:00:00.000Z"),
        createdById: memberId,
      },
    });
    manualProgramId = manualProgram.id;
    const opened = await openSession({
      actor,
      programId: manualProgram.id,
      windowStart: parseDateTimeInput("2029-12-31T09:00")!,
      windowEnd: parseDateTimeInput("2029-12-31T10:00")!,
    });
    if (!opened.ok) throw new Error(opened.reason);
    manualSessionId = opened.sessionId;

    const first = await markManually({ actor, sessionId: manualSessionId, userId: manualMemberIds[0]! });
    expect(first).toEqual({ ok: true });
    const duplicate = await markManually({ actor, sessionId: manualSessionId, userId: manualMemberIds[0]! });
    expect(duplicate).toEqual({ ok: false, reason: "DUPLICATE_CHECKIN" });

    await closeSession(actor, manualSessionId);
    const closed = await markManually({ actor, sessionId: manualSessionId, userId: manualMemberIds[1]! });
    expect(closed).toEqual({ ok: false, reason: "SESSION_CLOSED" });
  });

  it("rejects check-in before the WAT window opens", async () => {
    const early = await checkInByToken({
      actor: { id: earlyMemberId, status: "ACTIVE", campusId, assignments: [] },
      token,
      now: new Date("2030-01-01T08:30:00.000Z"),
    });
    expect(early).toEqual({ ok: false, reason: "OUTSIDE_WINDOW" });
  });

  it("rejects cancelled programs and duplicate active sessions", async () => {
    const cancelled = await prisma.program.create({
      data: {
        title: `QA cancelled program ${suffix}`,
        scope: "CAMPUS",
        campusId,
        status: "CANCELLED",
        startsAt: new Date("2030-02-01T09:00:00.000Z"),
        endsAt: new Date("2030-02-01T11:00:00.000Z"),
        createdById: memberId,
      },
    });
    cancelledProgramId = cancelled.id;
    const cancelledResult = await openSession({
      actor,
      programId: cancelled.id,
      windowStart: new Date("2030-02-01T09:00:00.000Z"),
      windowEnd: new Date("2030-02-01T11:00:00.000Z"),
    });
    expect(cancelledResult).toEqual({ ok: false, reason: "PROGRAM_NOT_ACTIVE" });

    const duplicateProgram = await prisma.program.create({
      data: {
        title: `QA duplicate session program ${suffix}`,
        scope: "CAMPUS",
        campusId,
        status: "SCHEDULED",
        startsAt: new Date("2030-02-02T09:00:00.000Z"),
        endsAt: new Date("2030-02-02T11:00:00.000Z"),
        createdById: memberId,
      },
    });
    duplicateProgramId = duplicateProgram.id;
    const first = await openSession({
      actor,
      programId: duplicateProgram.id,
      windowStart: new Date("2030-02-02T09:00:00.000Z"),
      windowEnd: new Date("2030-02-02T11:00:00.000Z"),
    });
    expect(first.ok).toBe(true);
    if (first.ok) duplicateSessionId = first.sessionId;
    const second = await openSession({
      actor,
      programId: duplicateProgram.id,
      windowStart: new Date("2030-02-02T09:00:00.000Z"),
      windowEnd: new Date("2030-02-02T11:00:00.000Z"),
    });
    expect(second).toEqual({ ok: false, reason: "SESSION_ALREADY_OPEN" });
  });
});
