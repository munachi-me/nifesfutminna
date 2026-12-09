import { existsSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CARDINAL_PROGRAMS,
  CORE_VALUES,
  FAMILIES,
  MISSION,
  SITE,
  SOCIALS,
  UNITS,
  VISION,
  WEEKLY_SCHEDULE,
} from "@/content/site";
import { HERO_PHOTO, PHOTOS } from "@/content/media";

describe("public website content", () => {
  it("uses the official local email address", () => {
    expect(SITE.email).toBe("nifesfutminna25@gmail.com");
  });

  it("contains the 13 local Cardinal Programs without duplicates", () => {
    expect(CARDINAL_PROGRAMS).toHaveLength(13);
    expect(new Set(CARDINAL_PROGRAMS.map((program) => program.title)).size).toBe(13);
    expect(CARDINAL_PROGRAMS.map((program) => program.title)).toContain("Project 10:10 (LIFE Outreach)");
  });

  it("contains the nine units and the Choir alias", () => {
    expect(UNITS).toHaveLength(9);
    expect(UNITS.find((unit) => unit.name.startsWith("Choir"))?.body).toMatch(/Lord's Habitation/);
    expect(UNITS.find((unit) => unit.name === "Choir (The Lord's Habitation)")?.designation).toBe("Music Director");
  });

  it("contains the five forum families and the FYB rule", () => {
    expect(FAMILIES).toHaveLength(5);
    expect(FAMILIES.find((family) => family.level === "500L")?.name).toBe("Beacon");
    expect(FAMILIES.find((family) => family.level === "500L")?.note).toMatch(/FYB Cord/);
  });

  it("uses the six confirmed official social profiles", () => {
    expect(SOCIALS.map((social) => social.href)).toEqual([
      "https://facebook.com/nifesfutminna",
      "https://instagram.com/nifesfutminna",
      "https://www.tiktok.com/@nifesfutminna",
      "https://audiomack.com/NIFESFUTMINNA",
      "https://open.spotify.com/show/0bRcfd9N6wG315jKBrO0z",
      "https://youtube.com/@Nifesfutminnaa",
    ]);
    expect(SOCIALS).toHaveLength(6);
  });

  it("publishes only the confirmed weekly schedule", () => {
    expect(WEEKLY_SCHEDULE).toEqual([
      { day: "Sunday", activity: "Sunday Service", time: "2:30 PM", campuses: "GK & Bosso" },
      { day: "Tuesday", activity: "Prayer Meeting", time: "7:00 PM", campuses: "GK & Bosso" },
      { day: "Thursday", activity: "Bible Study", time: "7:00 PM", campuses: "GK & Bosso" },
    ]);
  });

  it("keeps the official vision, mission and core values", () => {
    expect(VISION).toMatch(/movement of Christ-like students/i);
    expect(MISSION).toMatch(/evangelism and discipleship training/i);
    expect(CORE_VALUES).toHaveLength(10);
    expect(CORE_VALUES.every((value) => value.summary.length > 40)).toBe(true);
  });

  it("records a source, platform and publication date for every photo", () => {
    expect(new Set(PHOTOS.map((photo) => photo.src)).size).toBe(PHOTOS.length);
    for (const photo of PHOTOS) {
      expect(photo.sourceUrl).toMatch(/^https:\/\//);
      expect(photo.publishedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(photo.platform).toMatch(/Facebook|Instagram|YouTube|NIFES FUTMinna media/);
      expect(photo.credit).toBe("NIFES FUTMinna");
      expect(existsSync(path.join(process.cwd(), "public", photo.src.replace(/^\//, "")))).toBe(true);
    }
  });

  it("uses only 2026 photos from official channels", () => {
    for (const photo of PHOTOS) {
      expect(photo.publishedAt >= "2026-01-01").toBe(true);
    }
    expect(PHOTOS.some((photo) => photo.publishedAt >= "2026-11-01")).toBe(true);
    expect(PHOTOS.find((photo) => photo.key === "leadership")?.publishedAt).toBe("2026-11-30");
    expect(PHOTOS.find((photo) => photo.key === "outreach")?.publishedAt).toBe("2026-06-30");
  });

  it("uses a recent official hero image", () => {
    expect(HERO_PHOTO.key).toBe("website-worship");
    expect(HERO_PHOTO.platform).toBe("NIFES FUTMinna media");
    expect(HERO_PHOTO.publishedAt).toBe("2026-12-05");
    expect(HERO_PHOTO.sourceUrl).toContain("nifesfutminna.com.ng");
  });
});
