import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import { recordAudit } from "@/modules/audit/audit.service";
import { sendEmail } from "@/modules/notifications/services/email.service";
import { notify } from "@/modules/notifications/services/notification.service";
import type { EmailTransport } from "@/modules/notifications/types";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

suite("global record idempotency", () => {
  const auditKey = `qa-audit-${suffix}`;
  const emailKey = `qa-email-${suffix}`;
  const alertCategory = `QA_IDEMPOTENCY_${suffix}`;
  const alertMessage = `Repeated alert intake ${suffix}`;
  const notificationKey = `qa-notification-${suffix}`;
  let notificationUserId = "";
  let previousCronSecret: string | undefined;

  beforeAll(() => {
    previousCronSecret = process.env.CRON_SECRET;
    process.env.CRON_SECRET = `qa-cron-${suffix}`;
  });

  afterAll(async () => {
    await prisma.auditLog.deleteMany({ where: { idempotencyKey: auditKey } });
    await prisma.emailDeliveryRecord.deleteMany({ where: { dedupeKey: emailKey } });
    await prisma.notification.deleteMany({ where: { dedupeKey: notificationKey } });
    if (notificationUserId) await prisma.user.deleteMany({ where: { id: notificationUserId } });
    await prisma.adminAlert.deleteMany({ where: { category: alertCategory } });
    if (previousCronSecret === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = previousCronSecret;
  });

  it("records one audit row for one idempotency key", async () => {
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await recordAudit({
        actorType: "SYSTEM",
        action: "qa.idempotent",
        entityType: "QaRecord",
        entityId: suffix,
        reason: "Repeated request",
        idempotencyKey: auditKey,
      });
    }
    expect(await prisma.auditLog.count({ where: { idempotencyKey: auditKey } })).toBe(1);
  });

  it("does not create a second email delivery for a repeated dedupeKey", async () => {
    let sends = 0;
    const transport: EmailTransport = {
      name: "qa-test",
      isConfigured: () => true,
      send: async () => {
        sends += 1;
        return { ok: true, providerId: `qa-${suffix}` };
      },
    };
    const message = {
      to: `qa-idempotency-${suffix}@example.com`,
      subject: "Idempotency test",
      text: "Only one message should be created.",
      template: "qa-idempotency",
    };
    const first = await sendEmail(message, { transport, dedupeKey: emailKey });
    const second = await sendEmail(message, { transport, dedupeKey: emailKey });
    expect(first).toBe(true);
    expect(second).toBe(true);
    expect(sends).toBe(1);
    expect(await prisma.emailDeliveryRecord.count({ where: { dedupeKey: emailKey } })).toBe(1);
  });

  it("creates one in-app notification for one dedupeKey", async () => {
    const campus = await prisma.campus.findUniqueOrThrow({ where: { key: "GK" } });
    const user = await prisma.user.create({
      data: {
        name: `QA Notification ${suffix}`,
        email: `qa-notification-${suffix}@example.com`,
        campusId: campus.id,
        status: "ACTIVE",
      },
    });
    notificationUserId = user.id;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      await notify({
        userId: user.id,
        title: "Idempotent notification",
        body: "Only one in-app row should exist.",
        category: "SYSTEM",
        dedupeKey: notificationKey,
      });
    }
    expect(await prisma.notification.count({ where: { dedupeKey: notificationKey } })).toBe(1);
  });

  it("deduplicates concurrent alert intake for the same logical alert", async () => {
    const { POST } = await import("@/app/api/system/alert/route");
    const request = () => new Request("http://localhost/api/system/alert", {
      method: "POST",
      headers: {
        authorization: `Bearer ${process.env.CRON_SECRET}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({ category: alertCategory, message: alertMessage }),
    });

    const responses = await Promise.all([POST(request()), POST(request())]);
    expect(responses.map((response) => response.status).sort()).toEqual([200, 201]);
    expect(await prisma.adminAlert.count({ where: { category: alertCategory, message: alertMessage } })).toBe(1);
  });
});
