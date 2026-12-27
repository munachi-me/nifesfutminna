import sharp from "sharp";
import { describe, expect, it } from "vitest";
import {
  BIRTHDAY_ACCENTS,
  DEFAULT_BIRTHDAY_TEMPLATE,
  birthdayFlyerFileName,
  birthdayProfileHash,
  normalizeBirthdayTemplateSettings,
} from "@/modules/birthdays/birthday-flyer";
import { loadFont, templateAssetPath } from "@/modules/birthdays/flyer/assets";
import { renderBirthdayFlyer, validatePhoto } from "@/modules/birthdays/flyer/render";
import { FlyerTemplateUnavailableError, getFlyerTemplateConfig, requireFlyerTemplateConfig } from "@/modules/birthdays/flyer/template-registry";
import { JANUARY_TEMPLATE } from "@/modules/birthdays/flyer/templates/january";
import { fitTextBlock, sanitizeForFont, wrapWords } from "@/modules/birthdays/flyer/text-layout";

const config = JANUARY_TEMPLATE;
const content = {
  day: 15,
  month: 1,
  name: "Chiamaka Adaeze Nwachukwu-Okafor",
  familyName: "Glory",
  message: "In motivating people, you've got to engage their minds and their hearts.",
};
const scale = config.outputWidth / config.canvas.width;

async function rawRgba(file: Buffer) {
  return sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
}

async function solidPhoto(color: { r: number; g: number; b: number }) {
  return sharp({ create: { width: 600, height: 800, channels: 3, background: color } }).jpeg().toBuffer();
}

describe("birthday settings and file helpers", () => {
  it("normalizes template text and only accepts the approved palette", () => {
    expect(normalizeBirthdayTemplateSettings({ eyebrow: "  NIFES  ", accent: "not-a-colour" })).toEqual({
      ...DEFAULT_BIRTHDAY_TEMPLATE,
      eyebrow: "NIFES",
    });
    expect(normalizeBirthdayTemplateSettings({ accent: "#12ab34" }).accent).toBe(DEFAULT_BIRTHDAY_TEMPLATE.accent);
    expect(normalizeBirthdayTemplateSettings({ accent: BIRTHDAY_ACCENTS[1].value }).accent).toBe(BIRTHDAY_ACCENTS[1].value);
  });

  it("changes the cache key when the photo, family, template or message changes", () => {
    const member = { id: "m1", name: "A B", photoFileId: "f1", familyName: "Glory", campusKey: "GK", campusName: "GK", unitNames: [], academicLevel: null };
    const first = birthdayProfileHash(member, "january:1:1", DEFAULT_BIRTHDAY_TEMPLATE);
    expect(birthdayProfileHash({ ...member, photoFileId: "f2" }, "january:1:1", DEFAULT_BIRTHDAY_TEMPLATE)).not.toBe(first);
    expect(birthdayProfileHash({ ...member, familyName: "Other" }, "january:1:1", DEFAULT_BIRTHDAY_TEMPLATE)).not.toBe(first);
    expect(birthdayProfileHash(member, "january:1:2", DEFAULT_BIRTHDAY_TEMPLATE)).not.toBe(first);
    expect(birthdayProfileHash(member, "january:1:1", { ...DEFAULT_BIRTHDAY_TEMPLATE, message: "Other" })).not.toBe(first);
  });

  it("creates stable download filenames", () => {
    expect(birthdayFlyerFileName("Chiamaka Adaeze Nwachukwu-Okafor", 2026)).toBe(
      "NIFES-Birthday-Chiamaka-Adaeze-Nwachukwu-Okafor-2026.jpg",
    );
    expect(birthdayFlyerFileName("  ", 2026, "png")).toBe("NIFES-Birthday-Member-2026.png");
  });
});

describe("monthly template registry", () => {
  it("configures January only and never falls back to January for other months", () => {
    expect(getFlyerTemplateConfig(1)?.id).toBe("january");
    expect(getFlyerTemplateConfig(2)).toBeNull();
    expect(getFlyerTemplateConfig(13)).toBeNull();
    expect(() => requireFlyerTemplateConfig(2)).toThrow(FlyerTemplateUnavailableError);
  });

  it("keeps every text box inside the canvas and clear of the tagline", () => {
    const boxes = [config.date.box, config.name.box, config.family.box, config.message.box];
    for (const box of boxes) {
      expect(box.x).toBeGreaterThanOrEqual(0);
      expect(box.y).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width).toBeLessThanOrEqual(config.canvas.width);
      expect(box.y + box.height).toBeLessThanOrEqual(config.canvas.height);
      // Tagline occupies native y 3083-3117. No dynamic box may reach it.
      expect(box.y + box.height).toBeLessThan(3083);
    }
  });

  it("keeps the message box inside the rounded rectangle outline (x 457-2149, y 2635-2993)", () => {
    const box = config.message.box;
    expect(box.x).toBeGreaterThan(457 + 3);
    expect(box.x + box.width).toBeLessThan(2149 - 3);
    expect(box.y).toBeGreaterThan(2635 + 3);
    expect(box.y + box.height).toBeLessThan(2993 - 3);
  });
});

describe("text layout", () => {
  it("has glyphs for the date separator and wraps long text within the line limit", async () => {
    const font = await loadFont("Poppins-Bold.ttf");
    expect(font.charToGlyphIndex("•")).not.toBe(0);
    expect(sanitizeForFont(font, "Ada\u{1F600} Lovelace")).toBe("Ada Lovelace");
    const lines = wrapWords(font, "one two three four five six seven eight nine ten", 40, 400, 3);
    expect(lines === null || lines.length <= 3).toBe(true);
  }, 30_000);

  it("truncates an over-long message with an ellipsis instead of overflowing", async () => {
    const font = await loadFont("Poppins-Regular.ttf");
    const long = "word ".repeat(200);
    const fitted = fitTextBlock(font, long, config.message);
    expect(fitted.truncated).toBe(true);
    expect(fitted.lines).toBeLessThanOrEqual(config.message.maxLines);
  }, 30_000);
});

describe("template assets", () => {
  it("loads the clean January template, not the reference, at the configured native size", async () => {
    const clean = await sharp(templateAssetPath(config.cleanAsset)).metadata();
    expect(clean.width).toBe(config.canvas.width);
    expect(clean.height).toBe(config.canvas.height);
    expect(config.cleanAsset).toBe("january.png");
    expect(config.referenceAsset).toBe("january-reference.png");
  });

  it("rejects photos that are not supported images", async () => {
    await expect(validatePhoto(Buffer.from("not an image"))).rejects.toThrow("PHOTO_UNREADABLE");
    await expect(validatePhoto(Buffer.alloc(0))).rejects.toThrow("PHOTO_TOO_LARGE_OR_EMPTY");
  });
});

describe("flyer rendering", () => {
  it("renders a 1080x1350 JPEG and PNG with the clean template aspect ratio", async () => {
    const jpeg = await renderBirthdayFlyer({ config, content, photo: null });
    expect(jpeg.mimeType).toBe("image/jpeg");
    expect([jpeg.width, jpeg.height]).toEqual([1080, 1350]);
    const jpegMeta = await sharp(jpeg.buffer).metadata();
    expect([jpegMeta.width, jpegMeta.height]).toEqual([1080, 1350]);

    const png = await renderBirthdayFlyer({ config, content, photo: null, format: "png" });
    expect(png.mimeType).toBe("image/png");
    expect((await sharp(png.buffer).metadata()).format).toBe("png");
  }, 30_000);

  it("preserves the permanent tagline pixels exactly (PNG output, no lossy step)", async () => {
    const png = await renderBirthdayFlyer({ config, content, photo: null, format: "png" });
    const template = await sharp(templateAssetPath(config.cleanAsset))
      .resize({ width: config.outputWidth })
      .png()
      .toBuffer();
    const region = { left: 640, top: Math.round(3070 * scale), width: 320, height: 60 };
    const [a, b] = await Promise.all([
      rawRgba(await sharp(png.buffer).extract(region).png().toBuffer()),
      rawRgba(await sharp(template).extract(region).png().toBuffer()),
    ]);
    expect(a.data.equals(b.data)).toBe(true);
  }, 30_000);

  it("places the photo inside the frame opening and never over the gold frame", async () => {
    const blue = await solidPhoto({ r: 20, g: 60, b: 220 });
    const png = await renderBirthdayFlyer({ config, content, photo: blue, format: "png" });
    const raw = await rawRgba(png.buffer);
    const at = (x: number, y: number) => {
      const o = (y * (raw.info.width as number) + x) * 4;
      return [raw.data[o]!, raw.data[o + 1]!, raw.data[o + 2]!];
    };
    // Centre of the opening shows the photo (blue).
    const [r, , b] = at(540, 455);
    expect(b).toBeGreaterThan(150);
    expect(r).toBeLessThan(100);
    // A point in the gold frame ring, left of the opening, stays gold (red > blue).
    const [fr, , fb] = at(370, 500);
    expect(fr ?? 0).toBeGreaterThan(fb ?? 0);
  }, 30_000);

  it("renders long names and long messages without throwing", async () => {
    const result = await renderBirthdayFlyer({
      config,
      content: {
        ...content,
        name: "Abdulrahman Ibrahim Bello Mohammed Abubakar Usman Nasiru Garba Dahiru Musa Yakubu Tanko Sani Lawal",
        familyName: "Oluwaseun Adeyemi Bankole Olatunji",
        message: "Blessings upon blessings. ".repeat(40),
      },
      photo: null,
    });
    expect([result.width, result.height]).toEqual([1080, 1350]);
  }, 30_000);
});
