import { afterAll, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db/client";
import { retryEmailDelivery } from "@/modules/notifications/services/email.service";
import type { EmailTransport } from "@/modules/notifications/types";

const suite = process.env.DATABASE_URL ? describe : describe.skip;
const suffix = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
const createdIds: string[] = [];

const actor = {
  id: "qa-email-retry",
  status: "ACTIVE",
  isSuperAdmin: true,
  assignments: [],
};

suite("email retry idempotency", () => {
  afterAll(async () => {
    if (createdIds.length) await prisma.emailDeliveryRecord.deleteMany({ where: { id: { in: createdIds } } });
  });

  it("claims a failed record once when two retry requests race", async () => {
    const record = await prisma.emailDeliveryRecord.create({
      data: {
        toEmail: `qa-email-retry-${suffix}@example.com`,
        subject: "Retry idempotency",
        template: "qa-retry",
        status: "FAILED",
        attempts: 1,
        maxAttempts: 5,
        textBody: "Retry body",
        error: "SEND_FAILED",
      },
    });
    createdIds.push(record.id);

    let sends = 0;
    const transport: EmailTransport = {
      name: "test",
      isConfigured: () => true,
      send: async () => {
        sends += 1;
        await new Promise((resolve) => setTimeout(resolve, 25));
        return { ok: true, providerId: "test-provider" };
      },
    };

    const [first, second] = await Promise.all([
      retryEmailDelivery(actor, record.id, { transport }),
      retryEmailDelivery(actor, record.id, { transport }),
    ]);

    expect(sends).toBe(1);
    expect([first, second].filter((result) => result.ok)).toHaveLength(1);
    const stored = await prisma.emailDeliveryRecord.findUniqueOrThrow({ where: { id: record.id } });
    expect(stored.status).toBe("SENT");
    expect(stored.attempts).toBe(2);
  });
});
