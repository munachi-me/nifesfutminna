import { describe, expect, it } from "vitest";
import { emailTemplates, MAX_EMAIL_HTML_BYTES } from "@/modules/notifications/templates";

const shared = (html: string) => {
  expect(html).toContain("NIFES FUTMinna");
  expect(html).toContain("Students reaching students for Christ.");
  expect(html).toContain("Nigeria Fellowship of Evangelical Students, FUTMinna Chapter");
  expect(html).toContain("nifesfutminna.com.ng");
  expect(html).toContain("nifesfutminna25@gmail.com");
  expect(html).toContain("Facebook");
  expect(html).toContain("Instagram");
  expect(html).toContain("YouTube");
  expect(html).toContain("@media screen and (max-width: 620px)");
  expect(html).not.toContain("localhost");
  expect(Buffer.byteLength(html, "utf8")).toBeLessThan(MAX_EMAIL_HTML_BYTES);
};

describe("email templates", () => {
  it("sends a styled verification email with the code and spam guidance", () => {
    const rendered = emailTemplates.verificationCode("Ada", "123456");
    expect(rendered.subject).toContain("verification code");
    expect(rendered.text).toContain("123456");
    expect(rendered.text.toLowerCase()).toContain("spam");
    expect(rendered.html).toContain("123456");
    expect(rendered.html).toContain("background:#f7f2e8");
    shared(rendered.html);
  });

  it("verification emails contain a code and never a verification link", () => {
    const rendered = emailTemplates.verificationCode("Ada", "123456");
    expect(rendered.text).not.toContain("/verify-email/confirm");
    expect(rendered.html).not.toContain("/verify-email/confirm");
    expect(rendered.text.toLowerCase()).not.toContain("verification link");
    expect(rendered.html.toLowerCase()).not.toContain("verification link");
  });

  it("does not expose a verification-link template", () => {
    expect("verificationLink" in emailTemplates).toBe(false);
  });

  it("keeps the password reset flow link-based and moves localhost links to production", () => {
    const rendered = emailTemplates.passwordReset("http://localhost:3000/reset-password?token=abc123");
    expect(rendered.text).toContain("https://nifesfutminna.vercel.app/reset-password?token=abc123");
    expect(rendered.text).not.toContain("localhost");
    expect(rendered.html).toContain("https://nifesfutminna.vercel.app/reset-password?token=abc123");
    expect(rendered.html).toContain("Reset password");
    shared(rendered.html);

    const nested = emailTemplates.passwordReset(
      "http://localhost:3000/reset-password?token=abc123&callbackURL=http%3A%2F%2Flocalhost%3A3000%2Fdashboard",
    );
    expect(nested.text).not.toContain("localhost");
    expect(nested.html).not.toContain("localhost");
  });

  it("welcomes verified members without including verification secrets", () => {
    const rendered = emailTemplates.welcome("Ada");
    expect(rendered.text.toLowerCase()).toContain("verified");
    expect(rendered.text.toLowerCase()).toContain("active");
    expect(rendered.text).toContain("https://nifesfutminna.vercel.app/login");
    expect(rendered.text).not.toMatch(/\b\d{6}\b/);
    expect(rendered.text.toLowerCase()).not.toContain("password");
    shared(rendered.html);
  });

  it("renders every notification category with the shared brand and safe links", () => {
    for (const category of ["MEMBERSHIP", "PROGRAM", "ANNOUNCEMENT", "SERVICE", "SECURITY", "SYSTEM"] as const) {
      const rendered = emailTemplates.notification({
        title: `${category} update`,
        body: "<p>Your <strong>update</strong> is ready.</p>",
        category,
        link: "/admin/units/abc123",
      });
      expect(rendered.subject).toBe(`${category} update`);
      expect(rendered.text).toContain("Your update is ready.");
      expect(rendered.text).not.toContain("<p>");
      expect(rendered.text).toContain("https://nifesfutminna.vercel.app/admin");
      expect(rendered.text).not.toContain("abc123");
      shared(rendered.html);
    }
  });

  it("handles long names, special characters and missing optional content", () => {
    const rendered = emailTemplates.verificationCode("Ada <script>alert(1)</script>", "654321");
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.text).toContain("654321");
    shared(rendered.html);

    const longName = emailTemplates.verificationCode("A".repeat(120), "654321");
    expect(longName.text).toContain("…");
    shared(longName.html);

    const empty = emailTemplates.notification({ title: "Notice", body: "", category: "SYSTEM" });
    expect(empty.text).toContain("Open the platform for the full details.");
    shared(empty.html);
  });
});
