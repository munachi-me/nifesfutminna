import { afterEach, describe, expect, it } from "vitest";
import { gmailConfig, isGmailConfigured } from "@/modules/notifications/providers/gmail-smtp.provider";

const original = { ...process.env };

afterEach(() => {
  process.env = { ...original };
});

describe("Gmail SMTP configuration", () => {
  it("reports unconfigured when credentials are missing", () => {
    delete process.env.SMTP_USER;
    delete process.env.SMTP_PASSWORD;
    delete process.env.EMAIL_FROM;
    expect(isGmailConfigured()).toBe(false);
  });
  it("defaults to smtp.gmail.com:587", () => {
    delete process.env.SMTP_HOST;
    delete process.env.SMTP_PORT;
    const config = gmailConfig();
    expect(config.host).toBe("smtp.gmail.com");
    expect(config.port).toBe(587);
  });
  it("reports configured when user, app password and from are present", () => {
    process.env.SMTP_USER = "nifes@example.com";
    process.env.SMTP_PASSWORD = "app-password";
    process.env.EMAIL_FROM = "NIFES FUTMinna <nifes@example.com>";
    expect(isGmailConfigured()).toBe(true);
  });
});
