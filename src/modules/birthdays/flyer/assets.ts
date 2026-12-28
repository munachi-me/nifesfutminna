import { readFile } from "node:fs/promises";
import path from "node:path";
import * as opentypeModule from "opentype.js";
import type { Font } from "opentype.js";

/**
 * Locally stored template and font assets. Nothing here depends on fonts
 * installed on the host or on a browser. Files are read from the project's
 * assets directory, which the deployment must include in the function bundle.
 */
export const TEMPLATE_DIR = path.join(process.cwd(), "assets", "birthday-templates");
export const FONT_DIR = path.join(TEMPLATE_DIR, "fonts");

const SAFE_FILE_NAME = /^[A-Za-z0-9._-]+$/;

type FontParser = (buffer: ArrayBuffer) => Font;

type OpenTypeModuleShape = {
  parse?: unknown;
  default?: unknown;
};

function parserFrom(value: unknown): FontParser | undefined {
  if (typeof value === "function") return value as FontParser;
  if (typeof value === "object" && value !== null) {
    const parse = (value as { parse?: unknown }).parse;
    if (typeof parse === "function") return parse as FontParser;
  }
  return undefined;
}

/**
 * opentype.js 2.x has no `exports` map. Webpack resolves its ESM build (named
 * `parse`), while native Node/CommonJS exposes the parser on the default object.
 * Resolve both shapes instead of relying on one bundler-specific default import.
 */
export function resolveFontParser(
  moduleShape: OpenTypeModuleShape = opentypeModule as unknown as OpenTypeModuleShape,
): FontParser {
  const candidate = parserFrom(moduleShape.parse) ?? parserFrom(moduleShape.default);
  if (!candidate) throw new Error("FONT_PARSER_UNAVAILABLE: opentype.js did not expose a parse function");
  return candidate;
}

const FONT_SIGNATURES = new Set([
  0x00010000, // TrueType outlines
  0x4f54544f, // "OTTO" CFF outlines
  0x74727565, // "true"
  0x74746366, // "ttcf" collection
  0x774f4646, // "wOFF"
]);

function toFontArrayBuffer(fileName: string, buffer: Buffer): ArrayBuffer {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) throw new Error(`FONT_EMPTY: ${fileName}`);
  if (buffer.length < 12) throw new Error(`FONT_INVALID_BUFFER: ${fileName} is too small to be a font`);
  if (!FONT_SIGNATURES.has(buffer.readUInt32BE(0))) {
    throw new Error(`FONT_INVALID_SIGNATURE: ${fileName} does not look like a supported OpenType font`);
  }
  return buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
}

export function parseFontBuffer(fileName: string, buffer: Buffer, parser = resolveFontParser()): Font {
  const arrayBuffer = toFontArrayBuffer(fileName, buffer);
  try {
    const font = parser(arrayBuffer);
    if (!font || typeof font.charToGlyphIndex !== "function") {
      throw new Error("parser returned an invalid font object");
    }
    return font;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`FONT_PARSE_FAILED: ${fileName}: ${message}`);
  }
}

function assetPath(dir: string, fileName: string): string {
  // Asset names come from code, not users. Still refuse anything that could escape the folder.
  if (!SAFE_FILE_NAME.test(fileName) || fileName.includes("..")) {
    throw new Error(`Unsafe asset name: ${fileName}`);
  }
  return path.join(dir, fileName);
}

export function templateAssetPath(fileName: string): string {
  return assetPath(TEMPLATE_DIR, fileName);
}

const fontCache = new Map<string, Promise<Font>>();

export function loadFont(fileName: string): Promise<Font> {
  let cached = fontCache.get(fileName);
  if (!cached) {
    cached = readFile(assetPath(FONT_DIR, fileName))
      .then((buffer) => parseFontBuffer(fileName, buffer))
      .catch((error: unknown) => {
        const message = error instanceof Error ? error.message : String(error);
        if (message.startsWith("FONT_")) throw error;
        const code = (error as NodeJS.ErrnoException).code ?? "READ_ERROR";
        throw new Error(`FONT_READ_FAILED: ${fileName}: ${code}`);
      });
    // Do not cache failures, so a fixed deployment can recover without a restart.
    cached.catch(() => fontCache.delete(fileName));
    fontCache.set(fileName, cached);
  }
  return cached;
}
