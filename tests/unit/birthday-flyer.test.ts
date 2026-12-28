import { copyFile, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import * as opentypeModule from "opentype.js";
import {
  BIRTHDAY_ACCENTS,
  DEFAULT_BIRTHDAY_TEMPLATE,
  birthdayFlyerFileName,
  birthdayProfileHash,
  normalizeBirthdayTemplateSettings,
} from "@/modules/birthdays/birthday-flyer";
import {
  FONT_DIR,
  loadFont,
  parseFontBuffer,
  resolveFontParser,
  templateAssetPath,
} from "@/modules/birthdays/flyer/assets";
import { renderBirthdayFlyer, validatePhoto } from "@/modules/birthdays/flyer/render";
import {
  flyerTemplateUnavailableMessage,
  hasUsableFlyerTemplate,
  isFlyerTemplateConfigured,
  selectFlyerTemplate,
  selectFlyerTemplateFrom,
} from "@/modules/birthdays/flyer/template-registry";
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

async function changedBounds(a: Buffer, b: Buffer) {
  const [pa, pb] = await Promise.all([rawRgba(a), rawRgba(b)]);
  const width = pa.info.width as number;
  let minX = width;
  let minY = pa.info.height as number;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < pa.info.height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      const o = (y * width + x) * 4;
      if (pa.data[o] !== pb.data[o] || pa.data[o + 1] !== pb.data[o + 1] || pa.data[o + 2] !== pb.data[o + 2]) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  return { minX, maxX, minY, maxY };
}

function expectInsideChangedBox(
  bounds: { minX: number; maxX: number; minY: number; maxY: number },
  box: { x: number; y: number; width: number; height: number },
) {
  expect(bounds.minX).toBeGreaterThanOrEqual(Math.floor(box.x * scale) - 2);
  expect(bounds.maxX).toBeLessThanOrEqual(Math.ceil((box.x + box.width) * scale) + 2);
  expect(bounds.minY).toBeGreaterThanOrEqual(Math.floor(box.y * scale) - 2);
  expect(bounds.maxY).toBeLessThanOrEqual(Math.ceil((box.y + box.height) * scale) + 2);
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
    expect(birthdayFlyerFileName("Chiamaka Adaeze Nwachukwu-Okafor", 2026, "png")).toBe(
      "NIFES-Birthday-Chiamaka-Adaeze-Nwachukwu-Okafor-2026.png",
    );
    expect(birthdayFlyerFileName("  ", 2026, "png")).toBe("NIFES-Birthday-Member-2026.png");
  });
});

describe("monthly template registry", () => {
  it("uses January for every month while it is the only configured template", () => {
    expect(selectFlyerTemplate(1)).toMatchObject({ requestedMonth: 1, templateMonth: 1, isFallback: false });
    expect(selectFlyerTemplate(2)).toMatchObject({ requestedMonth: 2, templateMonth: 1, isFallback: true });
    expect(selectFlyerTemplate(12)).toMatchObject({ requestedMonth: 12, templateMonth: 1, isFallback: true });
    expect(isFlyerTemplateConfigured(1)).toBe(true);
    expect(isFlyerTemplateConfigured(2)).toBe(false);
    expect(hasUsableFlyerTemplate()).toBe(true);
  });

  it("returns an unavailable message only when no template exists at all", () => {
    expect(hasUsableFlyerTemplate({})).toBe(false);
    expect(flyerTemplateUnavailableMessage()).toContain("temporarily unavailable");
    expect(flyerTemplateUnavailableMessage()).not.toContain("February");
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

const FONT_FILES = ["BarlowCondensed-SemiBold.ttf", "Poppins-Bold.ttf", "Poppins-Regular.ttf"] as const;

async function fontArrayBuffer(fileName: string) {
  const buffer = await readFile(path.join(FONT_DIR, fileName));
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

describe("font loading", () => {
  it("resolves the production opentype module shape and parses every bundled font", async () => {
    const parser = resolveFontParser();
    expect(typeof parser).toBe("function");
    for (const fileName of FONT_FILES) {
      const font = await loadFont(fileName);
      expect(font.unitsPerEm, fileName).toBeGreaterThan(0);
      expect(font.charToGlyphIndex("A"), fileName).toBeGreaterThan(0);
    }
  }, 30_000);

  it("supports a CommonJS default-wrapped parser without relying on that shape alone", async () => {
    const parser = resolveFontParser({ default: { parse: opentypeModule.parse } });
    const font = parser(await fontArrayBuffer("Poppins-Regular.ttf"));
    expect(font.charToGlyphIndex("A")).toBeGreaterThan(0);
  }, 30_000);

  it("fails with a useful internal error when the parser is unavailable", () => {
    expect(() => resolveFontParser({})).toThrow("FONT_PARSER_UNAVAILABLE");
  });

  it("rejects empty, truncated and non-font buffers before parsing", () => {
    expect(() => parseFontBuffer("empty.ttf", Buffer.alloc(0))).toThrow("FONT_EMPTY");
    expect(() => parseFontBuffer("short.ttf", Buffer.from("short"))).toThrow("FONT_INVALID_BUFFER");
    const notAFont = Buffer.alloc(32);
    notAFont.write("not-a-font", 0, "ascii");
    expect(() => parseFontBuffer("fake.ttf", notAFont)).toThrow("FONT_INVALID_SIGNATURE");
  });

  it("reports parser failures with the font name and reason", async () => {
    const buffer = Buffer.from(await readFile(path.join(FONT_DIR, "Poppins-Regular.ttf")));
    expect(() => parseFontBuffer("Poppins-Regular.ttf", buffer, () => { throw new Error("parse exploded"); })).toThrow(
      "FONT_PARSE_FAILED: Poppins-Regular.ttf: parse exploded",
    );
  });

  it("evicts a failed font load so the same name can recover", async () => {
    const fileName = `recovery-${Date.now()}.ttf`;
    const target = path.join(FONT_DIR, fileName);
    await writeFile(target, Buffer.from("not a font, but long enough to reach signature validation"));
    try {
      await expect(loadFont(fileName)).rejects.toThrow("FONT_INVALID_SIGNATURE");
      await copyFile(path.join(FONT_DIR, "Poppins-Regular.ttf"), target);
      const recovered = await loadFont(fileName);
      expect(recovered.charToGlyphIndex("A")).toBeGreaterThan(0);
    } finally {
      await unlink(target).catch(() => undefined);
    }
  }, 30_000);
});

describe("text layout", () => {
  it("has glyphs for the date separator and wraps long text within the line limit", async () => {
    const font = await loadFont("BarlowCondensed-SemiBold.ttf");
    expect(font.charToGlyphIndex("•")).not.toBe(0);
    expect(sanitizeForFont(font, "Ada\u{1F600} Lovelace")).toBe("Ada Lovelace");
    const lines = wrapWords(font, "one two three four five six seven eight nine ten", 40, 400, 3);
    expect(lines === null || lines.length <= 3).toBe(true);
  }, 30_000);

  it("wraps a long name at a readable size instead of shrinking it to one tiny line", async () => {
    const font = await loadFont("BarlowCondensed-SemiBold.ttf");
    const fitted = fitTextBlock(font, "Abdulrahman Ibrahim Bello Mohammed Abubakar Usman Nasiru Garba", config.name);
    expect(fitted.lines).toBeGreaterThan(1);
    expect(fitted.size).toBeGreaterThan(config.name.minSize);
    expect(fitted.truncated).toBe(false);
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
    const reference = await sharp(templateAssetPath(config.referenceAsset!)).metadata();
    expect(clean.width).toBe(config.canvas.width);
    expect(clean.height).toBe(config.canvas.height);
    expect(reference.width).toBe(config.canvas.width);
    expect(reference.height).toBe(config.canvas.height);
    expect(config.cleanAsset).toBe("january.png");
    expect(config.referenceAsset).toBe("january-reference.png");
  });

  it("rejects photos that are missing, empty or not supported images", async () => {
    await expect(validatePhoto(Buffer.from("not an image"))).rejects.toThrow("PHOTO_UNREADABLE");
    await expect(validatePhoto(Buffer.alloc(0))).rejects.toThrow("PHOTO_REQUIRED");
    await expect(
      renderBirthdayFlyer({ config, content, photo: null as unknown as Buffer }),
    ).rejects.toThrow("PHOTO_REQUIRED");
  });
});

describe("flyer rendering", () => {
  it("renders a high-quality PNG by default at the clean template aspect ratio", async () => {
    const photo = await solidPhoto({ r: 20, g: 60, b: 220 });
    const png = await renderBirthdayFlyer({ config, content, photo });
    expect(png.mimeType).toBe("image/png");
    expect([png.width, png.height]).toEqual([1080, 1350]);
    const meta = await sharp(png.buffer).metadata();
    expect([meta.width, meta.height]).toEqual([1080, 1350]);
    expect(meta.format).toBe("png");
  }, 30_000);

  it("can also encode a JPEG download", async () => {
    const photo = await solidPhoto({ r: 20, g: 60, b: 220 });
    const jpeg = await renderBirthdayFlyer({ config, content, photo, format: "jpeg" });
    expect(jpeg.mimeType).toBe("image/jpeg");
    expect((await sharp(jpeg.buffer).metadata()).format).toBe("jpeg");
  }, 30_000);

  it("preserves the permanent tagline pixels exactly (PNG output, no lossy step)", async () => {
    const photo = await solidPhoto({ r: 20, g: 60, b: 220 });
    const png = await renderBirthdayFlyer({ config, content, photo });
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

  it("places the photo inside the frame opening and never leaves the chroma green visible", async () => {
    const blue = await solidPhoto({ r: 20, g: 60, b: 220 });
    const png = await renderBirthdayFlyer({ config, content, photo: blue });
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
    // No chroma-key green remains anywhere in the output.
    let green = 0;
    for (let i = 0; i < raw.data.length; i += 4) {
      const rr = raw.data[i]!;
      const gg = raw.data[i + 1]!;
      const bb = raw.data[i + 2]!;
      if (gg > 150 && gg - rr > 70 && gg - bb > 70) green += 1;
    }
    expect(green).toBe(0);
  }, 30_000);


  it("uses the actual birthday month even when the template is a fallback", async () => {
    const photo = await solidPhoto({ r: 20, g: 60, b: 220 });
    const selection = selectFlyerTemplateFrom({ 1: config }, 2)!;
    const [february, march] = await Promise.all([
      renderBirthdayFlyer({ config: selection.config, content: { ...content, month: 2 }, photo }),
      renderBirthdayFlyer({ config: selection.config, content: { ...content, month: 3 }, photo }),
    ]);
    expectInsideChangedBox(await changedBounds(february.buffer, march.buffer), config.date.box);
  }, 30_000);

  it("uses the selected template's own text geometry for a fallback", async () => {
    const photo = await solidPhoto({ r: 20, g: 60, b: 220 });
    const shifted = {
      ...config,
      id: "january-shifted",
      name: { ...config.name, box: { ...config.name.box, y: config.name.box.y - 80 } },
    };
    const selection = selectFlyerTemplateFrom({ 1: shifted }, 2)!;
    const [first, second] = await Promise.all([
      renderBirthdayFlyer({ config: selection.config, content: { ...content, month: 2 }, photo }),
      renderBirthdayFlyer({
        config: selection.config,
        content: { ...content, month: 2, name: "Different Full Name" },
        photo,
      }),
    ]);
    expectInsideChangedBox(await changedBounds(first.buffer, second.buffer), shifted.name.box);
  }, 30_000);

  it("draws the date only inside the measured date slot", async () => {
    const photo = await solidPhoto({ r: 20, g: 60, b: 220 });
    const [a, b] = await Promise.all([
      renderBirthdayFlyer({ config, content: { ...content, day: 15 }, photo }),
      renderBirthdayFlyer({ config, content: { ...content, day: 16 }, photo }),
    ]);
    expectInsideChangedBox(await changedBounds(a.buffer, b.buffer), config.date.box);
  }, 30_000);

  it("keeps name, family and message changes inside their configured boxes", async () => {
    const photo = await solidPhoto({ r: 20, g: 60, b: 220 });
    const base = await renderBirthdayFlyer({ config, content, photo });
    const [name, family, message] = await Promise.all([
      renderBirthdayFlyer({ config, content: { ...content, name: "Complete Full Name" }, photo }),
      renderBirthdayFlyer({ config, content: { ...content, familyName: "Rehoboth" }, photo }),
      renderBirthdayFlyer({ config, content: { ...content, message: "A short birthday blessing." }, photo }),
    ]);
    expectInsideChangedBox(await changedBounds(base.buffer, name.buffer), config.name.box);
    expectInsideChangedBox(await changedBounds(base.buffer, family.buffer), config.family.box);
    expectInsideChangedBox(await changedBounds(base.buffer, message.buffer), config.message.box);
  }, 60_000);

  it("renders long names and long messages without overflowing", async () => {
    const photo = await solidPhoto({ r: 20, g: 60, b: 220 });
    const result = await renderBirthdayFlyer({
      config,
      content: {
        ...content,
        name: "Abdulrahman Ibrahim Bello Mohammed Abubakar Usman Nasiru Garba Dahiru Musa Yakubu Tanko Sani Lawal",
        familyName: "Oluwaseun Adeyemi Bankole Olatunji",
        message: "Blessings upon blessings. ".repeat(40),
      },
      photo,
    });
    expect([result.width, result.height]).toEqual([1080, 1350]);
  }, 30_000);
});
