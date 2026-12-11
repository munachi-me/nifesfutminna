import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import { completeRegistration } from "@/modules/registration/registration.service";
import { sendVerifiedWelcome } from "@/modules/notifications/services/notification.service";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdUserIds: string[] = [];
const createdEmails: string[] = [];

async function createUser(label: string, verified = false) {
  const email = `qa-welcome-${label}-${suffix}@example.com`;
  const user = await prisma.user.create({
    data: { name: `QA Welcome ${label}`, email, emailVerified: verified, status: "ACTIVE" },
  });
  createdUserIds.push(user.id);
  createdEmails.push(email);
  return { user, email };
}

suite("verified welcome email", () => {
  afterAll(async () => {
    if (createdUserIds.length) {
      await prisma.notification.deleteMany({ where: { userId: { in: createdUserIds } } });
      await prisma.emailDeliveryRecord.deleteMany({ where: { relatedUserId: { in: createdUserIds } } });
      await prisma.user.deleteMany({ where: { id: { in: createdUserIds } } });
    }
    if (createdEmails.length) {
      await prisma.emailDeliveryRecord.deleteMany({ where: { toEmail: { in: createdEmails } } });
    }
  });

  it("does not send a welcome email during registration", async () => {
    const { user } = await createUser("registration");
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    await completeRegistration({
      userId: user.id,
      name: user.name,
      email: user.email,
      campusKey: campus.key,
      gender: "MALE",
      phone: "08000000000",
      department: "Computer Science",
      academicLevel: "200",
      location: "Hostel",
      birthdayDay: 14,
      birthdayMonth: 6,
    });
    const welcome = await prisma.emailDeliveryRecord.findFirst({
      where: { relatedUserId: user.id, template: "welcome" },
    });
    expect(welcome).toBeNull();
  });

  it("refuses to welcome an unverified account", async () => {
    const { user } = await createUser("unverified");
    const result = await sendVerifiedWelcome({ userId: user.id });
    expect(result).toEqual({ sent: false, reason: "NOT_VERIFIED" });
    expect(await prisma.emailDeliveryRecord.count({ where: { relatedUserId: user.id, template: "welcome" } })).toBe(0);
  });

  it("sends once and deduplicates repeated verification callbacks", async () => {
    const { user } = await createUser("verified", true);
    await sendVerifiedWelcome({ userId: user.id });
    await sendVerifiedWelcome({ userId: user.id });

    const records = await prisma.emailDeliveryRecord.findMany({
      where: { relatedUserId: user.id, template: "welcome" },
    });
    expect(records).toHaveLength(1);
    expect(records[0]?.dedupeKey).toBe(`welcome-verified:${user.id}`);
    expect(records[0]?.subject).toBe("Welcome to NIFES FUTMinna");
    expect(await prisma.notification.count({ where: { userId: user.id, title: "Welcome to NIFES FUTMinna" } })).toBe(1);
  });
});
