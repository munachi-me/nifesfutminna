import { describe, expect, it } from "vitest";
import { emailTemplates, MAX_EMAIL_HTML_BYTES } from "@/modules/notifications/templates";

describe("email templates", () => {
  it("sends a styled verification email with the code and spam guidance", () => {
    const rendered = emailTemplates.verificationCode("Ada", "123456");
    expect(rendered.subject).toContain("verification code");
    expect(rendered.text).toContain("123456");
    expect(rendered.text.toLowerCase()).toContain("spam");
    expect(rendered.html).toContain("123456");
    expect(rendered.html).toContain("background:#f7f2e8");
    expect(Buffer.byteLength(rendered.html, "utf8")).toBeLessThan(MAX_EMAIL_HTML_BYTES);
  });

  it("keeps the password reset flow link-based", () => {
    const url = "https://nifesfutminna.com.ng/reset-password?token=abc123";
    const rendered = emailTemplates.passwordReset(url);
    expect(rendered.text).toContain(url);
    expect(rendered.html).toContain(url);
    expect(rendered.html).toContain("Reset password");
    expect(Buffer.byteLength(rendered.html, "utf8")).toBeLessThan(MAX_EMAIL_HTML_BYTES);
  });

  it("tells new members to verify instead of saying verification is optional", () => {
    const rendered = emailTemplates.welcome("Ada");
    expect(rendered.text.toLowerCase()).toContain("verification code");
    expect(rendered.text.toLowerCase()).toContain("spam");
    expect(rendered.text.toLowerCase()).not.toContain("not required");
  });
});
