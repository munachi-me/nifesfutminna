import { readFile } from "node:fs/promises";
import path from "node:path";
import opentype, { type Font } from "opentype.js";

/**
 * Locally stored template and font assets. Nothing here depends on fonts
 * installed on the host or on a browser. Files are read from the project's
 * assets directory, which the deployment must include in the function bundle.
 */
export const TEMPLATE_DIR = path.join(process.cwd(), "assets", "birthday-templates");
export const FONT_DIR = path.join(TEMPLATE_DIR, "fonts");

const SAFE_FILE_NAME = /^[A-Za-z0-9._-]+$/;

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
    cached = readFile(assetPath(FONT_DIR, fileName)).then((buffer) => {
      const arrayBuffer = buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength) as ArrayBuffer;
      return opentype.parse(arrayBuffer);
    });
    // Do not cache failures, so a fixed deployment can recover without a restart.
    cached.catch(() => fontCache.delete(fileName));
    fontCache.set(fileName, cached);
  }
  return cached;
}
