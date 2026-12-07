import { SITE, SOCIALS } from "@/content/site";

export const MAX_EMAIL_HTML_BYTES = 100 * 1024;

const FONT_STACK = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const BRAND_INK = "#111016";
const BRAND_PINK = "#c2186f";
const BRAND_PINK_SOFT = "#ff9bce";
const PAGE_BG = "#f3efe6";
const CARD_BG = "#fffdf8";
const SOFT_BG = "#f7f2e8";
const BORDER = "#e5ded2";
const MUTED = "#6c6570";
const BODY_TEXT = "#3d3942";
const OFFICIAL_WEBSITE_URL = `https://${SITE.domain}`;
const DEPLOYED_APP_URL = "https://nifesfutminna.vercel.app";

function isLocalHost(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === "localhost" || host === "127.0.0.1" || host === "::1" || host.endsWith(".local");
}

/** Production-safe base URL for every link placed in an email. */
export function emailAppUrl(): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL ?? process.env.BETTER_AUTH_URL;
  if (!configured) return DEPLOYED_APP_URL;
  try {
    const url = new URL(configured);
    return isLocalHost(url.hostname) ? DEPLOYED_APP_URL : url.origin;
  } catch {
    return DEPLOYED_APP_URL;
  }
}

/** Converts a relative or localhost URL into an absolute production URL. */
export function emailUrl(value: string): string {
  try {
    const parsed = new URL(value);
    const url = isLocalHost(parsed.hostname)
      ? new URL(`${parsed.pathname}${parsed.search}${parsed.hash}`, emailAppUrl())
      : parsed;
    for (const [key, nestedValue] of Array.from(url.searchParams.entries())) {
      if (!/^https?:\/\//i.test(nestedValue)) continue;
      const nested = new URL(nestedValue);
      if (!isLocalHost(nested.hostname)) continue;
      url.searchParams.set(key, new URL(`${nested.pathname}${nested.search}${nested.hash}`, emailAppUrl()).toString());
    }
    return url.toString();
  } catch {
    return new URL(value.startsWith("/") ? value : `/${value}`, emailAppUrl()).toString();
  }
}

/** Keeps email calls-to-action on a safe landing page without internal IDs. */
export function emailLandingUrl(value: string): string {
  const url = new URL(emailUrl(value));
  if (url.pathname.startsWith("/admin")) return `${emailAppUrl()}/admin`;
  if (url.pathname.startsWith("/super-admin")) return `${emailAppUrl()}/super-admin`;
  return `${emailAppUrl()}/dashboard`;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[char] ?? char;
  });
}

export function stripHtml(value: string): string {
  return value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function emailParagraph(value: string, options: { muted?: boolean; small?: boolean } = {}): string {
  const size = options.small ? "13px" : "15px";
  const color = options.muted ? MUTED : BODY_TEXT;
  return `<p style="margin:0 0 16px;font-family:${FONT_STACK};font-size:${size};line-height:1.7;color:${color}">${escapeHtml(value)}</p>`;
}

export function emailCodeBlock(code: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 22px;border-collapse:separate;border-spacing:0"><tr><td align="center" bgcolor="${SOFT_BG}" class="email-code" style="padding:20px 14px;background:${SOFT_BG};border:1px solid ${BORDER};border-radius:14px;font-family:${FONT_STACK};font-size:34px;line-height:1.2;font-weight:800;letter-spacing:10px;color:${BRAND_INK};mso-line-height-rule:exactly">${escapeHtml(code)}</td></tr></table>`;
}

export function emailButton(label: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 18px"><tr><td align="center" bgcolor="${BRAND_PINK}" style="border-radius:999px;background:${BRAND_PINK};mso-padding-alt:13px 22px"><a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 22px;font-family:${FONT_STACK};font-size:14px;line-height:1.2;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${escapeHtml(label)}</a></td></tr></table>`;
}

export function emailDivider(): string {
  return `<div style="height:1px;background:${BORDER};margin:22px 0"></div>`;
}

function footerLink(label: string, href: string): string {
  return `<a href="${escapeHtml(href)}" style="color:${BRAND_PINK};font-family:${FONT_STACK};font-size:12px;line-height:1.8;text-decoration:none">${escapeHtml(label)}</a>`;
}

export function renderEmailLayout(input: {
  title: string;
  preheader: string;
  eyebrow?: string;
  bodyHtml: string;
  footerNote?: string;
}): string {
  const eyebrow = input.eyebrow ?? "Member account";
  const footerNote = input.footerNote ?? "This is an automated message from the NIFES FUTMinna member platform.";
  const socials = SOCIALS.filter((social) => ["facebook", "instagram", "youtube"].includes(social.key))
    .map((social) => footerLink(social.label, social.href))
    .join(` <span style="color:${BORDER}">·</span> `);

  return `<!doctype html>
<html lang="en" xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="x-apple-disable-message-reformatting" />
  <meta name="format-detection" content="telephone=no,address=no,email=no,date=no,url=no" />
  <meta name="color-scheme" content="light only" />
  <meta name="supported-color-schemes" content="light only" />
  <title>${escapeHtml(input.title)}</title>
  <!--[if mso]>
  <xml><o:OfficeDocumentSettings><o:PixelsPerInch>96</o:PixelsPerInch></o:OfficeDocumentSettings></xml>
  <![endif]-->
  <style>
    @media screen and (max-width: 620px) {
      .email-container { width: 100% !important; }
      .email-pad { padding-left: 20px !important; padding-right: 20px !important; }
      .email-title { font-size: 23px !important; line-height: 1.25 !important; }
      .email-code { font-size: 30px !important; letter-spacing: 7px !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background:${PAGE_BG};-webkit-text-size-adjust:100%;text-size-adjust:100%;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent;mso-hide:all">${escapeHtml(input.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${PAGE_BG}" style="border-collapse:collapse;background:${PAGE_BG}">
    <tr>
      <td align="center" style="padding:24px 12px">
        <!--[if mso]><table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0"><tr><td><![endif]-->
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" bgcolor="${CARD_BG}" class="email-container" style="width:100%;max-width:600px;border-collapse:separate;border-spacing:0;background:${CARD_BG};border:1px solid ${BORDER};border-radius:18px;overflow:hidden">
          <tr>
            <td class="email-pad" bgcolor="${BRAND_INK}" style="padding:24px 28px;background:${BRAND_INK}">
              <p style="margin:0;font-family:${FONT_STACK};font-size:11px;line-height:1.4;font-weight:800;letter-spacing:0.22em;text-transform:uppercase;color:${BRAND_PINK_SOFT}">NIFES FUTMinna</p>
              <p style="margin:7px 0 0;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:#b8b2c0">Students reaching students for Christ.</p>
              <p style="margin:10px 0 0;font-family:${FONT_STACK};font-size:11px;line-height:1.5;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#ffffff">${escapeHtml(eyebrow)}</p>
            </td>
          </tr>
          <tr>
            <td class="email-pad" style="padding:30px 28px 22px">
              <h1 class="email-title" style="margin:0 0 20px;font-family:${FONT_STACK};font-size:26px;line-height:1.22;font-weight:800;color:${BRAND_INK};mso-line-height-rule:exactly">${escapeHtml(input.title)}</h1>
              ${input.bodyHtml}
            </td>
          </tr>
          <tr>
            <td class="email-pad" bgcolor="${SOFT_BG}" style="padding:18px 28px 22px;background:${SOFT_BG};border-top:1px solid ${BORDER}">
              <p style="margin:0 0 10px;font-family:${FONT_STACK};font-size:12px;line-height:1.65;color:${MUTED}">${escapeHtml(footerNote)}</p>
              <p style="margin:0 0 4px;font-family:${FONT_STACK};font-size:12px;line-height:1.8;color:${MUTED}">${footerLink("nifesfutminna.com.ng", OFFICIAL_WEBSITE_URL)} <span style="color:${BORDER}">·</span> ${footerLink(SITE.email, `mailto:${SITE.email}`)}</p>
              <p style="margin:0 0 8px;font-family:${FONT_STACK};font-size:12px;line-height:1.8;color:${MUTED}">${socials}</p>
              <p style="margin:0 0 4px;font-family:${FONT_STACK};font-size:12px;line-height:1.65;color:${MUTED}">${escapeHtml(SITE.legalName)}</p>
              <p style="margin:0;font-family:${FONT_STACK};font-size:12px;line-height:1.65;color:${MUTED}">Gidan Kwano and Bosso campuses</p>
            </td>
          </tr>
        </table>
        <!--[if mso]></td></tr></table><![endif]-->
      </td>
    </tr>
  </table>
</body>
</html>`;
}
