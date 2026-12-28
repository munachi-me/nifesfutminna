// Minimal typings for the parts of opentype.js used by the birthday flyer renderer.
declare module "opentype.js" {
  export interface BoundingBox {
    x1: number;
    y1: number;
    x2: number;
    y2: number;
  }

  export interface Path {
    toPathData(decimalPlaces?: number): string;
    getBoundingBox(): BoundingBox;
  }

  export interface Font {
    unitsPerEm: number;
    tables: { os2?: { sCapHeight?: number } };
    charToGlyphIndex(char: string): number;
    getAdvanceWidth(text: string, fontSize: number, options?: Record<string, unknown>): number;
    getPath(text: string, x: number, y: number, fontSize: number, options?: Record<string, unknown>): Path;
  }

  /** OpenType/TrueType parser exported by opentype.js 2.x. */
  export function parse(buffer: ArrayBuffer): Font;
}
