export const MAX_EMAIL_HTML_BYTES = 100 * 1024;

const FONT_STACK = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const BRAND_INK = "#111016";
const BRAND_PINK = "#c2186f";
const BRAND_PINK_SOFT = "#ff9bce";
const PAGE_BG = "#f3efe6";
const CARD_BG = "#fffdf8";
const BORDER = "#e5ded2";
const MUTED = "#6c6570";

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[char] ?? char;
  });
}

export function emailParagraph(value: string, options: { muted?: boolean; small?: boolean } = {}): string {
  const size = options.small ? "13px" : "15px";
  const color = options.muted ? MUTED : "#3d3942";
  return `<p style="margin:0 0 16px;font-family:${FONT_STACK};font-size:${size};line-height:1.7;color:${color}">${escapeHtml(value)}</p>`;
}

export function emailCodeBlock(code: string): string {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;border-collapse:separate;border-spacing:0"><tr><td align="center" style="padding:20px 16px;background:#f7f2e8;border:1px solid ${BORDER};border-radius:14px;font-family:${FONT_STACK};font-size:34px;font-weight:800;letter-spacing:10px;color:${BRAND_INK}">${escapeHtml(code)}</td></tr></table>`;
}

export function emailButton(label: string, url: string): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 18px"><tr><td style="border-radius:999px;background:${BRAND_PINK}"><a href="${escapeHtml(url)}" style="display:inline-block;padding:13px 22px;font-family:${FONT_STACK};font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${escapeHtml(label)}</a></td></tr></table>`;
}

export function emailDivider(): string {
  return `<div style="height:1px;background:${BORDER};margin:22px 0"></div>`;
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
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta name="color-scheme" content="light only" />
  <title>${escapeHtml(input.title)}</title>
</head>
<body style="margin:0;padding:0;background:${PAGE_BG};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${escapeHtml(input.preheader)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;background:${PAGE_BG}">
    <tr>
      <td align="center" style="padding:24px 12px">
        <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;border-collapse:separate;border-spacing:0;background:${CARD_BG};border:1px solid ${BORDER};border-radius:18px;overflow:hidden">
          <tr>
            <td style="padding:24px 28px;background:${BRAND_INK}">
              <p style="margin:0;font-family:${FONT_STACK};font-size:11px;font-weight:800;letter-spacing:0.22em;text-transform:uppercase;color:${BRAND_PINK_SOFT}">NIFES FUTMinna</p>
              <p style="margin:8px 0 0;font-family:${FONT_STACK};font-size:12px;line-height:1.5;color:#b8b2c0">${escapeHtml(eyebrow)}</p>
            </td>
          </tr>
          <tr>
            <td style="padding:30px 28px 22px">
              <h1 style="margin:0 0 20px;font-family:${FONT_STACK};font-size:26px;line-height:1.2;font-weight:800;color:${BRAND_INK}">${escapeHtml(input.title)}</h1>
              ${input.bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 22px;background:#f7f2e8;border-top:1px solid ${BORDER}">
              <p style="margin:0 0 6px;font-family:${FONT_STACK};font-size:12px;line-height:1.6;color:${MUTED}">${escapeHtml(footerNote)}</p>
              <p style="margin:0;font-family:${FONT_STACK};font-size:12px;line-height:1.6;color:${MUTED}">NIFES FUTMinna · Gidan Kwano and Bosso campuses</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
