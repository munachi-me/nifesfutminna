import {
  emailButton,
  emailCodeBlock,
  emailDivider,
  emailAppUrl,
  emailLandingUrl,
  emailParagraph,
  emailUrl,
  escapeHtml,
  renderEmailLayout,
  stripHtml,
} from "./layout";
import { SITE } from "@/content/site";

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

type NotificationEmailCategory = "MEMBERSHIP" | "PROGRAM" | "ANNOUNCEMENT" | "SERVICE" | "SECURITY" | "SYSTEM";

const CATEGORY_LABELS: Record<NotificationEmailCategory, string> = {
  MEMBERSHIP: "Membership update",
  PROGRAM: "Program update",
  ANNOUNCEMENT: "Announcement",
  SERVICE: "Service request",
  SECURITY: "Account security",
  SYSTEM: "Account notice",
};

function safeName(value: string): string {
  const name = value.trim() || "there";
  return name.length > 80 ? `${name.slice(0, 77)}…` : name;
}

function safeSubject(value: string): string {
  const subject = value.replace(/\s+/g, " ").trim() || "NIFES FUTMinna";
  return subject.length > 140 ? `${subject.slice(0, 137)}…` : subject;
}

function render(
  title: string,
  lines: string[],
  options: {
    subject?: string;
    preheader?: string;
    eyebrow?: string;
    cta?: { label: string; url: string };
    code?: string;
    footerNote?: string;
    extraHtml?: string;
  } = {},
): RenderedEmail {
  const paragraphs = lines.map((line) => emailParagraph(line)).join("");
  const cta = options.cta ? emailButton(options.cta.label, options.cta.url) : "";
  const code = options.code ? emailCodeBlock(options.code) : "";
  const extra = options.extraHtml ?? "";
  const text = [
    title,
    "",
    ...lines,
    ...(options.code ? ["", `Verification code: ${options.code}`] : []),
    ...(options.cta ? ["", `${options.cta.label}: ${options.cta.url}`] : []),
    "",
    SITE.legalName,
    "Gidan Kwano and Bosso campuses",
    `${emailAppUrl()} · ${SITE.email}`,
  ].join("\n");

  return {
    subject: safeSubject(options.subject ?? title),
    text,
    html: renderEmailLayout({
      title,
      preheader: options.preheader ?? lines[0] ?? title,
      eyebrow: options.eyebrow,
      bodyHtml: `${paragraphs}${code}${cta}${extra}`,
      footerNote: options.footerNote,
    }),
  };
}

export const emailTemplates = {
  welcome: (name: string) =>
    render(
      "Welcome to NIFES FUTMinna",
      [
        `Hello, ${safeName(name)}.`,
        "Your NIFES FUTMinna account has been created. General membership is active immediately.",
        "Enter the 6-digit verification code sent to your email to open your member dashboard. If you did not see the code, check your spam or promotions folder, then request a new code from the verification page.",
        "After verification you can apply to units, join your forum family and register for programs.",
      ],
      {
        subject: "Welcome to NIFES FUTMinna — verify your email",
        preheader: "Your account is ready. Enter the verification code to open the member dashboard.",
        eyebrow: "Welcome",
        footerNote: "You received this email because an account was created with this address. If this was not you, contact the NIFES FUTMinna team.",
      },
    ),

  verificationCode: (name: string, code: string, expiresMinutes = 10) =>
    render(
      "Verify your email",
      [
        `Hello, ${safeName(name)}.`,
        "Use the verification code below to confirm this email address and open your member dashboard.",
        `The code expires in ${expiresMinutes} minutes. Do not share it with anyone.`,
        "If you did not see this email, check your spam or promotions folder. You can request a new code from the verification page if the code has expired.",
        "If you did not create a NIFES FUTMinna account, you can ignore this message. No account changes will be made without the code.",
      ],
      {
        subject: "Your NIFES FUTMinna verification code",
        preheader: `Your verification code expires in ${expiresMinutes} minutes.`,
        eyebrow: "Email verification",
        code,
        footerNote: "For your security, this code is single-use and expires. NIFES FUTMinna will never ask you to share it by phone or chat.",
      },
    ),

  membershipDecision: (kind: "Unit" | "Family", decision: string, reason?: string, link = "/dashboard/memberships") =>
    render(
      `${kind} application ${decision.toLowerCase()}`,
      [
        `Your ${kind.toLowerCase()} membership application was ${decision.toLowerCase()}.`,
        ...(reason ? [`Reason: ${reason}`] : []),
        "Review your membership status in the member dashboard.",
      ],
      {
        preheader: `Your ${kind.toLowerCase()} application was ${decision.toLowerCase()}.`,
        eyebrow: "Membership update",
        cta: { label: "Open membership", url: emailLandingUrl(link) },
        footerNote: "Membership decisions are also recorded in your member dashboard.",
      },
    ),

  announcement: (title: string, body: string, link = "/dashboard/announcements") =>
    render(
      title,
      [stripHtml(body), "Open the member dashboard for the full announcement and any attachments."],
      {
        subject: title,
        preheader: stripHtml(body).slice(0, 140),
        eyebrow: "Announcement",
        cta: { label: "Read announcement", url: emailLandingUrl(link) },
      },
    ),

  serviceUpdate: (status: string, details: string, link = "/dashboard/services") =>
    render(
      `Service request ${status.toLowerCase().replaceAll("_", " ")}`,
      [stripHtml(details), "You can follow the request from the member dashboard."],
      {
        preheader: stripHtml(details).slice(0, 140),
        eyebrow: "Service request",
        cta: { label: "View request", url: emailLandingUrl(link) },
      },
    ),

  security: (message: string, link = "/settings/security") =>
    render(
      "Security notice",
      [
        stripHtml(message),
        "If you do not recognise this activity, reset your password immediately and contact the NIFES FUTMinna team.",
      ],
      {
        preheader: stripHtml(message).slice(0, 140),
        eyebrow: "Account security",
        cta: { label: "Review security settings", url: emailLandingUrl(link) },
        footerNote: "Security notices are sent even when other email preferences are disabled.",
      },
    ),

  passwordReset: (url: string) => {
    const safeUrl = emailUrl(url);
    return render(
      "Reset your NIFES FUTMinna password",
      [
        "We received a request to reset the password for your NIFES FUTMinna member account.",
        "Use the button below to choose a new password. The link expires shortly and can only be used once.",
        "If the button does not work, copy and paste the link below into your browser.",
        "If you did not request this change, you can ignore this email. Your current password will remain unchanged.",
      ],
      {
        subject: "Reset your NIFES FUTMinna password",
        preheader: "Use the secure link to choose a new password. The link expires shortly.",
        eyebrow: "Password reset",
        cta: { label: "Reset password", url: safeUrl },
        extraHtml: `${emailDivider()}${emailParagraph(safeUrl, { muted: true, small: true })}`,
        footerNote: "For your security, do not forward this email. If you did not request a reset, no action is needed.",
      },
    );
  },

  notification: (input: {
    title: string;
    body: string;
    category: NotificationEmailCategory;
    link?: string;
    ctaLabel?: string;
  }) => {
    const body = stripHtml(input.body) || "Open the platform for the full details.";
    return render(
      input.title,
      [body, input.link ? "Sign in to the platform to view the full details and next steps." : "No action is required unless you need to review the update."],
      {
        subject: input.title,
        preheader: body.slice(0, 140),
        eyebrow: CATEGORY_LABELS[input.category] ?? "Account notice",
        cta: input.link ? { label: input.ctaLabel ?? "Open NIFES FUTMinna", url: emailLandingUrl(input.link) } : undefined,
        footerNote: "You are receiving this because of your NIFES FUTMinna account or a request you submitted.",
      },
    );
  },
};

export { MAX_EMAIL_HTML_BYTES } from "./layout";
export { escapeHtml };
