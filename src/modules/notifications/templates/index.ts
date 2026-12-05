export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

const wrapper = (title: string, body: string) =>
  `<!doctype html><html><body style="font-family:system-ui,sans-serif;color:#0f172a;line-height:1.5">` +
  `<h2 style="color:#3b3b98">${escapeHtml(title)}</h2>${body}` +
  `<hr style="border:none;border-top:1px solid #e2e8f0;margin:24px 0" />` +
  `<p style="font-size:12px;color:#64748b">NIFES FUTMinna · Gidan Kwano and Bosso campuses</p>` +
  `</body></html>`;

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => {
    const map: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
    return map[char] ?? char;
  });
}

function render(title: string, lines: string[]): RenderedEmail {
  const text = `${title}\n\n${lines.join("\n")}\n\nNIFES FUTMinna`;
  const html = wrapper(
    title,
    `<p>${lines.map(escapeHtml).join("</p><p>")}</p>`,
  );
  return { subject: title, text, html };
}

export const emailTemplates = {
  welcome: (name: string) =>
    render("Welcome to NIFES FUTMinna", [
      `Hello ${name},`,
      "Your account is active. General membership is automatic; you can now apply to units and to your cohort family.",
      "Email verification is not required.",
    ]),
  membershipDecision: (kind: "Unit" | "Family", decision: string, reason?: string) =>
    render(`${kind} application ${decision.toLowerCase()}`, [
      `Your ${kind.toLowerCase()} membership application was ${decision.toLowerCase()}.`,
      ...(reason ? [`Reason: ${reason}`] : []),
    ]),
  announcement: (title: string, body: string) =>
    render(title, [body]),
  serviceUpdate: (status: string, details: string) =>
    render(`Service request ${status.toLowerCase().replaceAll("_", " ")}`, [details]),
  security: (message: string) => render("Security notice", [message]),
  passwordReset: (url: string) =>
    render("Reset your NIFES FUTMinna password", [
      "Use the link below to reset your password. It expires shortly.",
      url,
      "If you did not request this, ignore this email.",
    ]),
};
