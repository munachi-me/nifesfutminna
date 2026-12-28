import sharp, { type Sharp } from "sharp";
import { loadFont, templateAssetPath } from "./assets";
import type { FlyerTemplateConfig, FontRole, PixelBox } from "./template-config";
import { fitSingleLine, fitTextBlock, sanitizeForFont } from "./text-layout";

/**
 * Deterministic birthday flyer renderer (Sharp + opentype.js only).
 *
 * Pipeline:
 * 1. Load the CLEAN template and resize it to the output width. The aspect
 *    ratio is preserved, so no distortion is introduced.
 * 2. Locate the photo opening (the chroma-green area inside the gold frame) by
 *    flood fill from a seed point, and check it against the measured bounds.
 * 3. Paint the opening white in the cached background, so no green remains.
 * 4. Fit the photo to the opening and mask it with the opening shape. The
 *    frame is never covered.
 * 5. Draw the text as SVG paths. Only the configured boxes are used, so the
 *    tagline and other permanent elements are untouched.
 */

export interface FlyerContent {
  day: number;
  month: number;
  name: string;
  familyName: string | null;
  message: string;
}

export interface RenderBirthdayFlyerInput {
  config: FlyerTemplateConfig;
  content: FlyerContent;
  /** Raw bytes of the member's stored profile photo. A flyer is never generated without one. */
  photo: Buffer;
  format?: "jpeg" | "png";
}

export interface RenderedBirthdayFlyer {
  buffer: Buffer;
  mimeType: "image/jpeg" | "image/png";
  width: number;
  height: number;
}

export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;
export const MAX_PHOTO_PIXELS = 40_000_000;
const ALLOWED_PHOTO_FORMATS = new Set(["jpeg", "png", "webp"]);


interface TemplateRaster {
  width: number;
  height: number;
  /** RGBA pixels of the background, with the photo opening painted white. */
  background: Buffer;
  /** 1 inside the photo opening, 0 elsewhere. Same size as the raster. */
  opening: Uint8Array;
  bounds: PixelBox;
}

const rasterCache = new Map<string, Promise<TemplateRaster>>();

function isChromaGreen(data: Buffer, offset: number): boolean {
  const r = data[offset] ?? 0;
  const g = data[offset + 1] ?? 0;
  const b = data[offset + 2] ?? 0;
  // Core chroma green, plus anti-aliased edge pixels that blend green into the gold frame.
  return (g > 200 && r < 90 && b < 90) || (g > 150 && g - r > 70 && g - b > 70);
}

function isGreenFringe(data: Buffer, offset: number): boolean {
  const r = data[offset] ?? 0;
  const g = data[offset + 1] ?? 0;
  const b = data[offset + 2] ?? 0;
  // A pixel on the green-to-gold transition, not solid gold or white background.
  return g > 170 && g + 8 >= r && g > b + 40;
}

/** Grow the opening by up to `passes` pixels to include the anti-aliased green fringe. */
function expandGreenFringe(
  data: Buffer,
  width: number,
  height: number,
  opening: Uint8Array,
  initial: PixelBox,
  passes = 2,
): PixelBox {
  let bounds = { ...initial };
  for (let pass = 0; pass < passes; pass += 1) {
    const left = Math.max(0, bounds.x - 1);
    const top = Math.max(0, bounds.y - 1);
    const right = Math.min(width - 1, bounds.x + bounds.width);
    const bottom = Math.min(height - 1, bounds.y + bounds.height);
    for (let y = top; y <= bottom; y += 1) {
      for (let x = left; x <= right; x += 1) {
        const index = y * width + x;
        if (opening[index] || !isGreenFringe(data, index * 4)) continue;
        opening[index] = 1;
        bounds = {
          x: Math.min(bounds.x, x),
          y: Math.min(bounds.y, y),
          width: Math.max(bounds.x + bounds.width, x + 1) - Math.min(bounds.x, x),
          height: Math.max(bounds.y + bounds.height, y + 1) - Math.min(bounds.y, y),
        };
      }
    }
  }
  return bounds;
}

/** Iterative flood fill over the chroma-green region that contains the seed. */
function floodFillOpening(data: Buffer, width: number, height: number, seedX: number, seedY: number) {
  const opening = new Uint8Array(width * height);
  const stack: number[] = [];
  const start = seedY * width + seedX;
  if (!isChromaGreen(data, start * 4)) throw new Error("PHOTO_OPENING_SEED_NOT_GREEN");
  opening[start] = 1;
  stack.push(start);
  let minX = width;
  let minY = height;
  let maxX = -1;
  let maxY = -1;
  while (stack.length > 0) {
    const index = stack.pop() as number;
    const x = index % width;
    const y = (index - x) / width;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    const neighbours = [
      x > 0 ? index - 1 : -1,
      x < width - 1 ? index + 1 : -1,
      y > 0 ? index - width : -1,
      y < height - 1 ? index + width : -1,
    ];
    for (const next of neighbours) {
      if (next < 0 || opening[next]) continue;
      if (!isChromaGreen(data, next * 4)) continue;
      opening[next] = 1;
      stack.push(next);
    }
  }
  return { opening, bounds: { x: minX, y: minY, width: maxX - minX + 1, height: maxY - minY + 1 } };
}

async function buildRaster(config: FlyerTemplateConfig): Promise<TemplateRaster> {
  const file = templateAssetPath(config.cleanAsset);
  const meta = await sharp(file).metadata();
  if (meta.width !== config.canvas.width || meta.height !== config.canvas.height) {
    throw new Error(
      `TEMPLATE_DIMENSION_MISMATCH: ${config.cleanAsset} is ${meta.width}x${meta.height}, expected ${config.canvas.width}x${config.canvas.height}`,
    );
  }

  const { data, info } = await sharp(file)
    .resize({ width: config.outputWidth })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const width = info.width;
  const height = info.height;
  const scale = config.outputWidth / config.canvas.width;
  const expectedHeight = Math.round(config.canvas.height * scale);
  if (height !== expectedHeight) throw new Error("TEMPLATE_ASPECT_MISMATCH");

  const seedX = Math.round(config.photo.seed.x * scale);
  const seedY = Math.round(config.photo.seed.y * scale);
  const { opening, bounds: initialBounds } = floodFillOpening(data, width, height, seedX, seedY);
  const bounds = expandGreenFringe(data, width, height, opening, initialBounds);

  const expected = config.photo.expectedBounds;
  const tolerance = config.photo.tolerance * scale + 1;
  const drift = [
    Math.abs(bounds.x - expected.x * scale),
    Math.abs(bounds.y - expected.y * scale),
    Math.abs(bounds.width - expected.width * scale),
    Math.abs(bounds.height - expected.height * scale),
  ];
  if (drift.some((value) => value > tolerance)) {
    throw new Error(`PHOTO_OPENING_CALIBRATION_MISMATCH: bounds ${JSON.stringify(bounds)}`);
  }

  for (let index = 0; index < opening.length; index += 1) {
    if (!opening[index]) continue;
    const offset = index * 4;
    data[offset] = 255;
    data[offset + 1] = 255;
    data[offset + 2] = 255;
    data[offset + 3] = 255;
  }

  return { width, height, background: data, opening, bounds };
}

function loadRaster(config: FlyerTemplateConfig): Promise<TemplateRaster> {
  const key = `${config.id}:${config.configVersion}:${config.cleanAsset}`;
  let cached = rasterCache.get(key);
  if (!cached) {
    cached = buildRaster(config);
    cached.catch(() => rasterCache.delete(key));
    rasterCache.set(key, cached);
  }
  return cached;
}

export async function validatePhoto(photo: Buffer): Promise<void> {
  if (!Buffer.isBuffer(photo) || photo.length === 0) throw new Error("PHOTO_REQUIRED");
  if (photo.length > MAX_PHOTO_BYTES) throw new Error("PHOTO_TOO_LARGE_OR_EMPTY");
  let format: string | undefined;
  let width = 0;
  let height = 0;
  try {
    const meta = await sharp(photo, { limitInputPixels: MAX_PHOTO_PIXELS }).metadata();
    format = meta.format;
    width = meta.width ?? 0;
    height = meta.height ?? 0;
  } catch {
    throw new Error("PHOTO_UNREADABLE");
  }
  if (!format || !ALLOWED_PHOTO_FORMATS.has(format)) throw new Error("PHOTO_FORMAT_UNSUPPORTED");
  if (width < 1 || height < 1) throw new Error("PHOTO_UNREADABLE");
}

/** Photo fitted to the opening and clipped to its exact shape, so it never covers the frame. */
async function photoLayer(raster: TemplateRaster, config: FlyerTemplateConfig, photo: Buffer) {
  const { bounds, opening, width } = raster;
  const mask = Buffer.alloc(bounds.width * bounds.height * 4);
  for (let y = 0; y < bounds.height; y += 1) {
    for (let x = 0; x < bounds.width; x += 1) {
      const source = (bounds.y + y) * width + (bounds.x + x);
      const offset = (y * bounds.width + x) * 4;
      mask[offset + 3] = opening[source] ? 255 : 0;
    }
  }
  const maskPng = await sharp(mask, { raw: { width: bounds.width, height: bounds.height, channels: 4 } })
    .png()
    .toBuffer();

  await validatePhoto(photo);
  const fitted = await sharp(photo, { limitInputPixels: MAX_PHOTO_PIXELS })
    .rotate()
    .resize(bounds.width, bounds.height, { fit: "cover", position: config.photo.position })
    .png()
    .toBuffer();
  const base: Sharp = sharp(fitted);
  const clipped = await base.composite([{ input: maskPng, blend: "dest-in" }]).png().toBuffer();
  return { input: clipped, left: bounds.x, top: bounds.y };
}

function pad2(value: number, label: string, max: number): string {
  if (!Number.isInteger(value) || value < 1 || value > max) throw new Error(`INVALID_${label}`);
  return String(value).padStart(2, "0");
}

async function textOverlay(config: FlyerTemplateConfig, content: FlyerContent): Promise<Buffer> {
  const fontFor = async (role: FontRole) => loadFont(config.fonts[role].file);
  const [display, family, body] = await Promise.all([fontFor("display"), fontFor("family"), fontFor("body")]);
  const fonts: Record<FontRole, typeof display> = { display, family, body };

  const day = pad2(content.day, "DAY", 31);
  const month = pad2(content.month, "MONTH", 12);
  const date = fitSingleLine(
    fonts[config.date.font],
    [
      { text: day, color: config.date.dayColor },
      { text: "•", color: config.date.ink },
      { text: month, color: config.date.ink },
    ],
    config.date.box,
    config.date.maxSize,
    config.date.minSize,
  );

  const name = fitTextBlock(fonts[config.name.font], content.name, config.name);

  const familyLabel = content.familyName
    ? `${sanitizeForFont(fonts[config.family.font], content.familyName).toUpperCase()} FAMILY`
    : "FAMILY";
  const familyText = fitTextBlock(fonts[config.family.font], familyLabel, config.family);

  const message = fitTextBlock(fonts[config.message.font], content.message, config.message);

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${config.outputWidth}" height="${Math.round(
    (config.outputWidth * config.canvas.height) / config.canvas.width,
  )}" viewBox="0 0 ${config.canvas.width} ${config.canvas.height}">${date.svg}${name.svg}${familyText.svg}${message.svg}</svg>`;
  return Buffer.from(svg);
}

export async function renderBirthdayFlyer(input: RenderBirthdayFlyerInput): Promise<RenderedBirthdayFlyer> {
  const { config, content } = input;
  const raster = await loadRaster(config);
  const [layer, text] = await Promise.all([
    photoLayer(raster, config, input.photo),
    textOverlay(config, content),
  ]);

  const composed = sharp(raster.background, {
    raw: { width: raster.width, height: raster.height, channels: 4 },
  }).composite([layer, { input: text, left: 0, top: 0 }]);

  const format = input.format ?? "png";
  const buffer =
    format === "png"
      ? await composed.png({ compressionLevel: 9, adaptiveFiltering: true }).toBuffer()
      : await composed.jpeg({ quality: 94, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();

  const meta = await sharp(buffer).metadata();
  if (meta.width !== raster.width || meta.height !== raster.height) throw new Error("OUTPUT_DIMENSION_MISMATCH");

  return {
    buffer,
    mimeType: format === "png" ? "image/png" : "image/jpeg",
    width: raster.width,
    height: raster.height,
  };
}
