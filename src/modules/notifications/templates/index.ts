import {
  emailButton,
  emailCodeBlock,
  emailDivider,
  emailParagraph,
  escapeHtml,
  renderEmailLayout,
} from "./layout";

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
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
    "NIFES FUTMinna · Gidan Kwano and Bosso campuses",
  ].join("\n");

  return {
    subject: options.subject ?? title,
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
      `Welcome, ${name}`,
      [
        "Your NIFES FUTMinna account has been created.",
        "Enter the 6-digit verification code we sent to your email to open your member dashboard. If you did not see the code, check your spam or promotions folder, then request a new code from the verification page.",
        "After verification you can apply to units, join your forum family and register for programs.",
      ],
      {
        subject: "Welcome to NIFES FUTMinna — verify your email",
        preheader: "Your account is ready. Verify your email to open the member dashboard.",
        eyebrow: "Welcome",
        footerNote: "You received this email because an account was created with this address. If this was not you, contact the NIFES FUTMinna team.",
      },
    ),

  verificationLink: (name: string, url: string, expiresMinutes = 60) =>
    render(
      `Verify your email, ${name}`,
      [
        "Welcome to NIFES FUTMinna. Confirm this email address to open your member dashboard.",
        `This verification link expires in ${expiresMinutes} minutes and can only be used once.`,
        "If the link has expired, request a new one from the verification page.",
        "If you did not create a NIFES FUTMinna account, you can ignore this message.",
      ],
      {
        subject: "Verify your NIFES FUTMinna email",
        preheader: "Confirm your email address to open the member dashboard.",
        eyebrow: "Email verification",
        cta: { label: "Verify email", url },
        footerNote: "For your security, this link is single-use and expires. NIFES FUTMinna will never ask you to share it.",
      },
    ),

  verificationCode: (name: string, code: string, expiresMinutes = 10) =>
    render(
      `Verify your email, ${name}`,
      [
        "Welcome to NIFES FUTMinna. Use the verification code below to confirm this email address and open your member dashboard.",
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

  membershipDecision: (kind: "Unit" | "Family", decision: string, reason?: string) =>
    render(
      `${kind} application ${decision.toLowerCase()}`,
      [
        `Your ${kind.toLowerCase()} membership application was ${decision.toLowerCase()}.`,
        ...(reason ? [`Reason: ${reason}`] : []),
        "You can review your membership status from the member dashboard.",
      ],
      {
        preheader: `Your ${kind.toLowerCase()} application was ${decision.toLowerCase()}.`,
        eyebrow: "Membership update",
      },
    ),

  announcement: (title: string, body: string) =>
    render(
      title,
      [body, "Open the member dashboard for the full announcement and any attachments."],
      {
        subject: title,
        preheader: body.slice(0, 140),
        eyebrow: "Announcement",
      },
    ),

  serviceUpdate: (status: string, details: string) =>
    render(
      `Service request ${status.toLowerCase().replaceAll("_", " ")}`,
      [details, "You can follow the request from the member dashboard."],
      {
        preheader: details.slice(0, 140),
        eyebrow: "Service request",
      },
    ),

  security: (message: string) =>
    render(
      "Security notice",
      [
        message,
        "If you do not recognise this activity, reset your password immediately and contact the NIFES FUTMinna team.",
      ],
      {
        preheader: message.slice(0, 140),
        eyebrow: "Account security",
      },
    ),

  passwordReset: (url: string) =>
    render(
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
        cta: { label: "Reset password", url },
        extraHtml: `${emailDivider()}${emailParagraph(url, { muted: true, small: true })}`,
        footerNote: "For your security, do not forward this email. If you did not request a reset, no action is needed.",
      },
    ),
};

export { MAX_EMAIL_HTML_BYTES } from "./layout";
export { escapeHtml };
