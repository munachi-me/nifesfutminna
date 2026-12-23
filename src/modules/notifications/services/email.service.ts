import { prisma } from "@/lib/db/client";
import { gmailSmtpTransport } from "../providers/gmail-smtp.provider";
import type { EmailMessage, EmailTransport } from "../types";

export interface SendEmailOptions {
  transport?: EmailTransport;
  maxAttempts?: number;
  sleep?: (ms: number) => Promise<void>;
  category?: string;
  relatedUserId?: string;
  entityType?: string;
  entityId?: string;
  /** Prevents duplicate queue records for the same business event. */
  dedupeKey?: string;
  /** Retry needs the payload; callers handling sensitive mail may opt out. */
  storePayload?: boolean;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function getEmailTransport(): EmailTransport {
  return gmailSmtpTransport;
}

export function isEmailConfigured(): boolean {
  return getEmailTransport().isConfigured();
}

/**
 * Provider-independent send with bounded retries and durable delivery records.
 * Failures never throw: notification delivery must not break business flows.
 * Credentials and message content are never logged.
 */
export async function sendEmail(message: EmailMessage, options: SendEmailOptions = {}): Promise<boolean> {
  const transport = options.transport ?? getEmailTransport();
  const maxAttempts = Math.max(1, options.maxAttempts ?? 3);
  const sleep = options.sleep ?? defaultSleep;

  if (options.dedupeKey) {
    const existing = await prisma.emailDeliveryRecord.findUnique({ where: { dedupeKey: options.dedupeKey } });
    if (existing) return existing.status === "SENT";
  }

  let record;
  try {
    record = await prisma.emailDeliveryRecord.create({
      data: {
        toEmail: message.to,
        subject: message.subject,
        template: message.template,
        category: options.category ?? null,
        relatedUserId: options.relatedUserId ?? null,
        entityType: options.entityType ?? null,
        entityId: options.entityId ?? null,
        dedupeKey: options.dedupeKey ?? null,
        provider: transport.name,
        maxAttempts,
        status: "QUEUED",
        textBody: options.storePayload === false ? null : message.text,
        htmlBody: options.storePayload === false ? null : (message.html ?? null),
      },
    });
  } catch (error) {
    // Concurrent callbacks can race the unique dedupe key; treat the winner as
    // authoritative instead of failing the business flow.
    if (options.dedupeKey && (error as { code?: string }).code === "P2002") {
      const existing = await prisma.emailDeliveryRecord.findUnique({ where: { dedupeKey: options.dedupeKey } });
      return existing?.status === "SENT";
    }
    throw error;
  }

  if (!transport.isConfigured()) {
    await prisma.emailDeliveryRecord.update({
      where: { id: record.id },
      data: { status: "SKIPPED", error: "EMAIL_NOT_CONFIGURED", attempts: 0 },
    });
    return false;
  }

  let lastError: string | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    await prisma.emailDeliveryRecord.update({
      where: { id: record.id },
      data: { status: attempt === 1 ? "SENDING" : "RETRYING", attempts: attempt, lastAttemptAt: new Date() },
    });
    const result = await transport.send(message);
    if (result.ok) {
      await prisma.emailDeliveryRecord.update({
        where: { id: record.id },
        data: {
          status: "SENT",
          acceptedAt: new Date(),
          providerId: result.providerId ?? null,
          error: null,
          nextRetryAt: null,
        },
      });
      return true;
    }
    lastError = result.error ?? "SEND_FAILED";
    if (attempt < maxAttempts) await sleep(250 * attempt);
  }

  await prisma.emailDeliveryRecord.update({
    where: { id: record.id },
    data: {
      status: "FAILED",
      attempts: maxAttempts,
      error: lastError ?? "SEND_FAILED",
      nextRetryAt: new Date(Date.now() + 15 * 60_000),
    },
  });
  return false;
}

export async function sendTemplatedEmail(params: {
  to: string;
  template: string;
  rendered: { subject: string; text: string; html: string };
  options?: SendEmailOptions;
}): Promise<boolean> {
  return sendEmail(
    {
      to: params.to,
      subject: params.rendered.subject,
      text: params.rendered.text,
      html: params.rendered.html,
      template: params.template,
    },
    params.options,
  );
}

export interface RetryEmailResult {
  ok: boolean;
  reason?: string;
  status?: string;
}

/**
 * Retries a failed record in place. The original record is never duplicated,
 * and already-sent messages are rejected before contacting the provider.
 */
export async function retryEmailDelivery(
  actor: { isSuperAdmin?: boolean; id: string; status: string; assignments: readonly unknown[] },
  recordId: string,
  options: { transport?: EmailTransport } = {},
): Promise<RetryEmailResult> {
  const allowed = actor.isSuperAdmin === true ||
    (actor.assignments as { permissions: readonly string[] }[]).some((assignment) =>
      assignment.permissions.includes("system:manage"),
    );
  if (!allowed) return { ok: false, reason: "FORBIDDEN" };

  const record = await prisma.emailDeliveryRecord.findUnique({ where: { id: recordId } });
  if (!record) return { ok: false, reason: "NOT_FOUND" };
  if (record.status === "SENT") return { ok: false, reason: "ALREADY_SENT", status: record.status };
  if (record.status === "SENDING" || record.status === "RETRYING") {
    return { ok: false, reason: "IN_PROGRESS", status: record.status };
  }
  if (record.status !== "FAILED" && record.status !== "SKIPPED") {
    return { ok: false, reason: "NOT_RETRYABLE", status: record.status };
  }
  if (!record.textBody) return { ok: false, reason: "PAYLOAD_UNAVAILABLE", status: record.status };
  if (record.attempts >= 10) return { ok: false, reason: "RETRY_LIMIT_REACHED", status: record.status };

  const transport = options.transport ?? getEmailTransport();
  if (!transport.isConfigured()) {
    await prisma.emailDeliveryRecord.update({
      where: { id: record.id },
      data: { status: "FAILED", error: "EMAIL_NOT_CONFIGURED", lastAttemptAt: new Date() },
    });
    return { ok: false, reason: "EMAIL_NOT_CONFIGURED", status: "FAILED" };
  }

  // Claim the retry atomically so two concurrent requests cannot send twice.
  const claimed = await prisma.emailDeliveryRecord.updateMany({
    where: { id: record.id, status: { in: ["FAILED", "SKIPPED"] }, attempts: { lt: 10 } },
    data: { status: "RETRYING", attempts: { increment: 1 }, lastAttemptAt: new Date() },
  });
  if (claimed.count === 0) return { ok: false, reason: "IN_PROGRESS", status: "RETRYING" };

  const result = await transport.send({
    to: record.toEmail,
    subject: record.subject ?? "NIFES FUTMinna notification",
    text: record.textBody,
    html: record.htmlBody ?? undefined,
    template: record.template,
  });
  if (result.ok) {
    await prisma.emailDeliveryRecord.update({
      where: { id: record.id },
      data: {
        status: "SENT",
        acceptedAt: new Date(),
        providerId: result.providerId ?? null,
        error: null,
        nextRetryAt: null,
      },
    });
    return { ok: true, status: "SENT" };
  }

  await prisma.emailDeliveryRecord.update({
    where: { id: record.id },
    data: {
      status: "FAILED",
      error: (result.error ?? "SEND_FAILED").slice(0, 500),
      nextRetryAt: new Date(Date.now() + 15 * 60_000),
    },
  });
  return { ok: false, reason: "SEND_FAILED", status: "FAILED" };
}
