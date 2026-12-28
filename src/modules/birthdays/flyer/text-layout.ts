import type { Font } from "opentype.js";
import type { PixelBox } from "./template-config";

/**
 * Text layout using opentype.js glyph metrics. Text is converted to SVG paths,
 * so rendering does not depend on system fonts or a browser. Every block is
 * fitted inside its box: first by shrinking the font size, then by wrapping,
 * then by truncating with an ellipsis as a last resort.
 */

export interface TextRun {
  text: string;
  color: string;
}

export interface FittedText {
  svg: string;
  size: number;
  lines: number;
  truncated: boolean;
}

interface BlockOptions {
  box: PixelBox;
  color: string;
  maxSize: number;
  minSize: number;
  maxLines: number;
  lineHeight: number;
}

const ELLIPSIS = "…";

/** Drop characters the font has no glyph for, and collapse whitespace. */
export function sanitizeForFont(font: Font, value: string): string {
  let out = "";
  for (const char of value.replace(/\s+/g, " ").trim()) {
    if (char === " " || font.charToGlyphIndex(char) !== 0) out += char;
  }
  return out.replace(/\s+/g, " ").trim();
}

function advance(font: Font, text: string, size: number): number {
  return font.getAdvanceWidth(text, size);
}

function capHeight(font: Font, size: number): number {
  const cap = font.tables.os2?.sCapHeight ?? font.unitsPerEm * 0.7;
  return (cap / font.unitsPerEm) * size;
}

function blockHeight(font: Font, lineCount: number, size: number, lineHeight: number): number {
  return (lineCount - 1) * lineHeight * size + capHeight(font, size);
}

/** Greedy word wrap. Returns null when the text cannot fit in `maxLines` lines at this size. */
export function wrapWords(font: Font, text: string, size: number, maxWidth: number, maxLines: number): string[] | null {
  const words = text.split(" ").filter(Boolean);
  if (words.length === 0) return null;
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (advance(font, candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (!current) return null; // a single word is wider than the box
    lines.push(current);
    if (lines.length >= maxLines) return null;
    if (advance(font, word, size) > maxWidth) return null;
    current = word;
  }
  if (current) lines.push(current);
  return lines.length <= maxLines ? lines : null;
}

function linePaths(font: Font, lines: TextRun[][], box: PixelBox, size: number, lineHeight: number): string {
  const cap = capHeight(font, size);
  const top = box.y + (box.height - blockHeight(font, lines.length, size, lineHeight)) / 2;
  let svg = "";
  lines.forEach((runs, index) => {
    const baseline = top + cap + index * lineHeight * size;
    const width = runs.reduce((total, run) => total + advance(font, run.text, size), 0);
    let x = box.x + (box.width - width) / 2;
    for (const run of runs) {
      if (!run.text) continue;
      const d = font.getPath(run.text, x, baseline, size).toPathData(2);
      svg += `<path fill="${run.color}" d="${d}"/>`;
      x += advance(font, run.text, size);
    }
  });
  return svg;
}

/** Single line of coloured runs, e.g. the date "DD•MM", shrunk to fit. */
export function fitSingleLine(
  font: Font,
  runs: TextRun[],
  box: PixelBox,
  maxSize: number,
  minSize: number,
): FittedText {
  const cleanRuns = runs.map((run) => ({ ...run, text: sanitizeForFont(font, run.text) }));
  for (let size = maxSize; size >= minSize; size -= 1) {
    const width = cleanRuns.reduce((total, run) => total + advance(font, run.text, size), 0);
    if (width <= box.width && capHeight(font, size) <= box.height) {
      return { svg: linePaths(font, [cleanRuns], box, size, 1), size, lines: 1, truncated: false };
    }
  }
  throw new Error("TEXT_DOES_NOT_FIT");
}

/** Multi-line text block. Shrinks first, then wraps, then truncates. */
export function fitTextBlock(font: Font, value: string, options: BlockOptions): FittedText {
  const text = sanitizeForFont(font, value);
  if (!text) return { svg: "", size: options.minSize, lines: 0, truncated: false };

  // Prefer the largest readable size. A long name may wrap to two lines rather
  // than shrinking to an unreadably small single line.
  for (let size = options.maxSize; size >= options.minSize; size -= 1) {
    for (let lineCount = 1; lineCount <= options.maxLines; lineCount += 1) {
      if (blockHeight(font, lineCount, size, options.lineHeight) > options.box.height) continue;
      const lines = wrapWords(font, text, size, options.box.width, lineCount);
      if (lines) {
        return {
          svg: linePaths(
            font,
            lines.map((line) => [{ text: line, color: options.color }]),
            options.box,
            size,
            options.lineHeight,
          ),
          size,
          lines: lines.length,
          truncated: false,
        };
      }
    }
  }

  // Last resort at the minimum size: keep the longest prefix that fits, with an ellipsis.
  // Binary search keeps this fast for long messages.
  const size = options.minSize;
  let low = 0;
  let high = text.length;
  let best: FittedText | null = null;
  while (low <= high) {
    const mid = (low + high) >> 1;
    const shortened = `${text.slice(0, mid).trimEnd()}${ELLIPSIS}`;
    const lines = wrapWords(font, shortened, size, options.box.width, options.maxLines);
    if (lines && blockHeight(font, lines.length, size, options.lineHeight) <= options.box.height) {
      best = {
        svg: linePaths(font, lines.map((line) => [{ text: line, color: options.color }]), options.box, size, options.lineHeight),
        size,
        lines: lines.length,
        truncated: true,
      };
      low = mid + 1;
    } else {
      high = mid - 1;
    }
  }
  if (best) return best;
  throw new Error("TEXT_DOES_NOT_FIT");
}
