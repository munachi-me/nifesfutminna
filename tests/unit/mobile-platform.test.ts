import { describe, expect, it } from "vitest";
import { bearerToken } from "@/lib/auth/mobile";
import { mapAnnouncement, mapProgram, mobilePhotoUrl } from "@/lib/api/mobile";
import { expoPushProvider } from "@/modules/notifications/providers/expo-push.provider";
import { webPushProvider } from "@/modules/notifications/providers/web-push.provider";

describe("mobile bearer authentication", () => {
  it("reads a case-insensitive bearer token", () => {
    expect(bearerToken(new Request("https://example.test", { headers: { authorization: "Bearer abc123" } }))).toBe("abc123");
    expect(bearerToken(new Request("https://example.test", { headers: { authorization: "bearer xyz" } }))).toBe("xyz");
  });

  it("rejects missing, empty and non-bearer authorization", () => {
    expect(bearerToken(new Request("https://example.test"))).toBeNull();
    expect(bearerToken(new Request("https://example.test", { headers: { authorization: "Bearer   " } }))).toBeNull();
    expect(bearerToken(new Request("https://example.test", { headers: { authorization: "Basic abc" } }))).toBeNull();
  });
});

describe("mobile DTO mapping", () => {
  it("maps a program without a location and marks registration", () => {
    const program = mapProgram(
      {
        id: "p1",
        title: "Freshers' Summit",
        description: null,
        startsAt: new Date("2027-01-10T09:00:00.000Z"),
        endsAt: null,
        scope: "CAMPUS",
        campus: { name: "GK Campus" },
        registrations: [{ userId: "u1" }],
      },
      "u1",
    );
    expect(program.location).toBeNull();
    expect(program.registered).toBe(true);
    expect(program.startsAt).toBe("2027-01-10T09:00:00.000Z");
  });

  it("maps announcements and profile photo URLs", () => {
    const announcement = mapAnnouncement({
      id: "a1",
      title: "Welcome",
      body: "Body",
      isPinned: true,
      createdAt: new Date("2027-01-01T00:00:00.000Z"),
      expiresAt: null,
      audience: "CAMPUS",
    });
    expect(announcement.isPinned).toBe(true);
    expect(announcement.expiresAt).toBeNull();
    expect(mobilePhotoUrl("u1", "f1")).toBe("/api/members/u1/photo");
    expect(mobilePhotoUrl("u1", null)).toBeNull();
  });
});

describe("push providers", () => {
  it("always configures the Expo push provider", () => {
    expect(expoPushProvider.isConfigured()).toBe(true);
  });

  it("requires VAPID keys for Web Push and fails safely without them", async () => {
    const previousPublic = process.env.WEB_PUSH_VAPID_PUBLIC_KEY;
    const previousPrivate = process.env.WEB_PUSH_VAPID_PRIVATE_KEY;
    delete process.env.WEB_PUSH_VAPID_PUBLIC_KEY;
    delete process.env.WEB_PUSH_VAPID_PRIVATE_KEY;
    try {
      expect(webPushProvider.isConfigured()).toBe(false);
      const results = await webPushProvider.send(
        [{ token: "endpoint", endpoint: "https://push.example/1", p256dh: "key", auth: "auth" }],
        { title: "Hello", body: "Body" },
      );
      expect(results[0]?.ok).toBe(false);
      expect(results[0]?.error).toBe("WEB_PUSH_NOT_CONFIGURED");
    } finally {
      if (previousPublic) process.env.WEB_PUSH_VAPID_PUBLIC_KEY = previousPublic;
      else delete process.env.WEB_PUSH_VAPID_PUBLIC_KEY;
      if (previousPrivate) process.env.WEB_PUSH_VAPID_PRIVATE_KEY = previousPrivate;
      else delete process.env.WEB_PUSH_VAPID_PRIVATE_KEY;
    }
  });
});
