import { prisma } from "@/lib/db/client";
import { gmailSmtpTransport } from "../providers/gmail-smtp.provider";
import type { EmailMessage, EmailTransport } from "../types";

export interface SendEmailOptions {
  transport?: EmailTransport;
  maxAttempts?: number;
  sleep?: (ms: number) => Promise<void>;
}

const defaultSleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export function getEmailTransport(): EmailTransport {
  return gmailSmtpTransport;
}

export function isEmailConfigured(): boolean {
  return getEmailTransport().isConfigured();
}

/**
 * Provider-independent send with bounded retries and delivery records.
 * Failures never throw: notification delivery must not break business flows.
 * Credentials and message content are never logged.
 */
export async function sendEmail(message: EmailMessage, options: SendEmailOptions = {}): Promise<boolean> {
  const transport = options.transport ?? getEmailTransport();
  const maxAttempts = options.maxAttempts ?? 3;
  const sleep = options.sleep ?? defaultSleep;

  if (!transport.isConfigured()) {
    await recordDelivery(message, "SKIPPED", 0, "EMAIL_NOT_CONFIGURED").catch(() => undefined);
    return false;
  }

  let lastError: string | undefined;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const result = await transport.send(message);
    if (result.ok) {
      await recordDelivery(message, "SENT", attempt, undefined, result.providerId).catch(() => undefined);
      return true;
    }
    lastError = result.error ?? "SEND_FAILED";
    if (attempt < maxAttempts) await sleep(250 * attempt);
  }

  await recordDelivery(message, "FAILED", maxAttempts, lastError).catch(() => undefined);
  return false;
}

async function recordDelivery(
  message: EmailMessage,
  status: "SENT" | "FAILED" | "SKIPPED",
  attempts: number,
  error?: string,
  providerId?: string,
): Promise<void> {
  await prisma.emailDeliveryRecord.create({
    data: {
      toEmail: message.to,
      template: message.template,
      provider: "gmail-smtp",
      providerId,
      attempts,
      status,
      error,
    },
  });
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
