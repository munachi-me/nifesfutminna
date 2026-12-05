import nodemailer, { type Transporter } from "nodemailer";
import type { EmailMessage, EmailSendResult, EmailTransport } from "../types";

/**
 * Gmail SMTP transport. SMTP_PASSWORD must be a Gmail App Password (not the
 * normal account password). Credentials never reach client code.
 */
export function gmailConfig() {
  const host = process.env.SMTP_HOST ?? "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT ?? 587);
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASSWORD;
  const from = process.env.EMAIL_FROM;
  return { host, port, user, pass, from };
}

export function isGmailConfigured(): boolean {
  const { user, pass, from } = gmailConfig();
  return Boolean(user && pass && from);
}

function createTransport(): Transporter {
  const { host, port, user, pass } = gmailConfig();
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    requireTLS: port === 587,
    auth: { user: user!, pass: pass! },
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
}

export const gmailSmtpTransport: EmailTransport = {
  name: "gmail-smtp",

  isConfigured: isGmailConfigured,

  async send(message: EmailMessage): Promise<EmailSendResult> {
    const { from } = gmailConfig();
    if (!isGmailConfigured()) return { ok: false, error: "EMAIL_NOT_CONFIGURED" };
    try {
      const transport = createTransport();
      const info = await transport.sendMail({
        from: from!,
        to: message.to,
        subject: message.subject,
        text: message.text,
        html: message.html,
      });
      return { ok: true, providerId: info.messageId };
    } catch (error) {
      // Redact message content and credentials; keep the transport error only.
      const code = (error as { code?: string }).code ?? "SEND_FAILED";
      return { ok: false, error: String(code).slice(0, 200) };
    }
  },
};
