import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  BIRTHDAY_ACCENTS,
  DEFAULT_BIRTHDAY_TEMPLATE,
  birthdayFlyerFileName,
  birthdayProfileHash,
  normalizeBirthdayTemplateSettings,
  renderBirthdayFlyer,
} from "@/modules/birthdays/birthday-flyer";

const member = {
  id: "member-1",
  name: "Chiamaka Adaeze Nwachukwu-Okafor",
  photoFileId: "file-1",
  campusKey: "GK",
  campusName: "Gidan Kwano",
  familyName: "Rehoboth",
  unitNames: ["Choir", "Press/Media"],
  academicLevel: "300",
  designation: "Music Director GK",
};

describe("birthday flyer generation", () => {
  it("normalizes template text and only accepts the approved celebration palette", () => {
    expect(normalizeBirthdayTemplateSettings({ eyebrow: "  NIFES  ", accent: "not-a-colour" })).toEqual({
      ...DEFAULT_BIRTHDAY_TEMPLATE,
      eyebrow: "NIFES",
    });
    expect(normalizeBirthdayTemplateSettings({ accent: "#12ab34" }).accent).toBe(DEFAULT_BIRTHDAY_TEMPLATE.accent);
    expect(normalizeBirthdayTemplateSettings({ accent: BIRTHDAY_ACCENTS[1].value }).accent).toBe(BIRTHDAY_ACCENTS[1].value);
    expect(normalizeBirthdayTemplateSettings(null)).toEqual(DEFAULT_BIRTHDAY_TEMPLATE);
  });

  it("changes the cache hash when profile data, designation, chapter or template version changes", () => {
    const first = birthdayProfileHash(member, 1, DEFAULT_BIRTHDAY_TEMPLATE);
    expect(birthdayProfileHash({ ...member, photoFileId: "file-2" }, 1, DEFAULT_BIRTHDAY_TEMPLATE)).not.toBe(first);
    expect(birthdayProfileHash({ ...member, designation: "President GK" }, 1, DEFAULT_BIRTHDAY_TEMPLATE)).not.toBe(first);
    expect(birthdayProfileHash(member, 2, DEFAULT_BIRTHDAY_TEMPLATE)).not.toBe(first);
    expect(birthdayProfileHash(member, 1, { ...DEFAULT_BIRTHDAY_TEMPLATE, accent: BIRTHDAY_ACCENTS[1].value })).not.toBe(first);
    expect(birthdayProfileHash(member, 1, { ...DEFAULT_BIRTHDAY_TEMPLATE, chapter: "GK Chapter" })).not.toBe(first);
  });

  it("creates stable, readable download filenames for both formats", () => {
    expect(birthdayFlyerFileName("Chiamaka Adaeze Nwachukwu-Okafor", 2026)).toBe(
      "NIFES-Birthday-Chiamaka-Adaeze-Nwachukwu-Okafor-2026.jpg",
    );
    expect(birthdayFlyerFileName("Chiamaka Adaeze Nwachukwu-Okafor", 2026, "png")).toBe(
      "NIFES-Birthday-Chiamaka-Adaeze-Nwachukwu-Okafor-2026.png",
    );
    expect(birthdayFlyerFileName("  ", 2026)).toBe("NIFES-Birthday-Member-2026.jpg");
  });

  it("renders a 1080x1350 JPEG with no photo and a long name", async () => {
    const result = await renderBirthdayFlyer({
      member,
      template: DEFAULT_BIRTHDAY_TEMPLATE,
      photo: null,
      logo: null,
    });
    const metadata = await sharp(result.buffer).metadata();
    expect(metadata.format).toBe("jpeg");
    expect(metadata.width).toBe(1080);
    expect(metadata.height).toBe(1350);
    expect(result.buffer.byteLength).toBeGreaterThan(40_000);
    expect(result.mimeType).toBe("image/jpeg");
  });

  it("renders a profile photo and keeps the output deterministic in size", async () => {
    const photo = await sharp({ create: { width: 800, height: 900, channels: 3, background: "#8c6b58" } }).png().toBuffer();
    const result = await renderBirthdayFlyer({
      member,
      template: { ...DEFAULT_BIRTHDAY_TEMPLATE, accent: BIRTHDAY_ACCENTS[1].value },
      photo,
      logo: null,
    });
    const metadata = await sharp(result.buffer).metadata();
    expect(metadata.format).toBe("jpeg");
    expect(metadata.width).toBe(1080);
    expect(metadata.height).toBe(1350);
  });

  it("renders a high-resolution PNG for the PNG download option", async () => {
    const result = await renderBirthdayFlyer({
      member,
      template: DEFAULT_BIRTHDAY_TEMPLATE,
      photo: null,
      logo: null,
      format: "png",
    });
    const metadata = await sharp(result.buffer).metadata();
    expect(metadata.format).toBe("png");
    expect(metadata.width).toBe(1080);
    expect(metadata.height).toBe(1350);
    expect(result.mimeType).toBe("image/png");
    expect(result.fileName).toMatch(/\.png$/);
  });

  it("uses the approved blue and gold palette rather than the old magenta accent", async () => {
    const result = await renderBirthdayFlyer({
      member,
      template: DEFAULT_BIRTHDAY_TEMPLATE,
      photo: null,
      logo: null,
      format: "png",
    });
    const { data, info } = await sharp(result.buffer).raw().toBuffer({ resolveWithObject: true });
    const center = ((Math.floor(info.height / 2) * info.width) + Math.floor(info.width / 2)) * info.channels;
    const [red, green, blue] = [data[center] ?? 0, data[center + 1] ?? 0, data[center + 2] ?? 0];
    expect(blue).toBeGreaterThan(red);
    expect(blue).toBeGreaterThan(green);
  });
});
