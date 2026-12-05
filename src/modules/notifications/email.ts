import { prisma } from "@/lib/db/client";

/**
 * Email provider abstraction (Resend implementation). Swap the transport
 * without touching business logic. Delivery attempts are recorded so
 * failures can be monitored and alerted on (spec 12.4).
 */
export interface EmailPayload {
  userId?: string;
  to?: string;
  title: string;
  body: string;
  category: string;
}

export async function queueEmail(payload: EmailPayload): Promise<void> {
  const to = payload.to ?? (payload.userId ? (await prisma.user.findUnique({ where: { id: payload.userId }, select: { email: true } }))?.email : undefined);
  if (!to) return;
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!apiKey || !from) {
    await prisma.emailDeliveryRecord.create({
      data: { toEmail: to, template: payload.category, status: "FAILED", error: "Email provider not configured" },
    });
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to, subject: payload.title, text: payload.body }),
    });
    await prisma.emailDeliveryRecord.create({
      data: {
        toEmail: to,
        template: payload.category,
        status: res.ok ? "SENT" : "FAILED",
        providerId: res.headers.get("x-resend-id") ?? undefined,
        error: res.ok ? undefined : `HTTP ${res.status}`,
      },
    });
  } catch (err) {
    await prisma.emailDeliveryRecord.create({
      data: { toEmail: to, template: payload.category, status: "FAILED", error: String(err).slice(0, 500) },
    });
  }
}
