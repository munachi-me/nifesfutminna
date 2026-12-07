import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import { sendProgramReminders } from "@/modules/programs/program-reminders.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("program reminder dispatch", () => {
  let campusId = "";
  let unitId = "";
  let userId = "";
  let programId = "";

  beforeAll(async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    campusId = campus.id;
    const unit = await prisma.unit.create({
      data: { campusId, key: `QA_REMINDER_${suffix}`, name: `QA Reminder Unit ${suffix}`, headDesignation: "QA Cord" },
    });
    unitId = unit.id;
    const user = await prisma.user.create({
      data: {
        name: `QA Reminder Member ${suffix}`,
        email: `qa-reminder-${suffix}@example.com`,
        campusId,
        status: "ACTIVE",
        emailVerified: true,
      },
    });
    userId = user.id;
    await prisma.unitMembership.create({ data: { unitId, userId } });
    const program = await prisma.program.create({
      data: {
        title: `QA Reminder Program ${suffix}`,
        scope: "UNIT",
        campusId,
        unitId,
        startsAt: new Date(Date.now() + 60 * 60 * 1000),
        status: "SCHEDULED",
      },
    });
    programId = program.id;
  });

  afterAll(async () => {
    await prisma.emailDeliveryRecord.deleteMany({ where: { relatedUserId: userId } });
    await prisma.program.deleteMany({ where: { id: programId } });
    await prisma.unit.deleteMany({ where: { id: unitId } });
    await prisma.user.deleteMany({ where: { id: userId } });
  });

  it("sends one reminder per member and stays idempotent", async () => {
    const now = new Date();
    const first = await sendProgramReminders({ now, programId });
    expect(first.sent).toBe(1);
    expect(await prisma.programReminder.count({ where: { programId, userId, kind: "2H" } })).toBe(1);

    const second = await sendProgramReminders({ now, programId });
    expect(second.sent).toBe(0);
    expect(second.skipped).toBeGreaterThanOrEqual(1);
    expect(await prisma.programReminder.count({ where: { programId, userId } })).toBe(1);

    const email = await prisma.emailDeliveryRecord.findFirst({ where: { relatedUserId: userId } });
    expect(email?.template).toBe("notification-program");
    expect(email?.textBody).toContain("NIFES FUTMinna");
    expect(email?.textBody).not.toContain("localhost");
    expect(email?.htmlBody).toContain("Students reaching students for Christ.");
  });
});
