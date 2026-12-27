/**
 * Positioning and typography configuration for one monthly flyer template.
 *
 * Every coordinate here is in NATIVE pixels of the clean template image
 * (`canvas`). The renderer scales them to the output width, so this file never
 * needs to know the output resolution. Keep this file free of rendering logic:
 * adding a month means adding one config object plus its two template images.
 */

export interface PixelBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Keys of `FlyerTemplateConfig.fonts`. Each role maps to one locally stored font file. */
export type FontRole = "display" | "family" | "body";

export interface TextFieldSpec {
  /** Area (native px) the text must stay inside. Text is never drawn outside it. */
  box: PixelBox;
  font: FontRole;
  /** Largest font size tried (native px). */
  maxSize: number;
  /** Smallest font size allowed before wrapping/truncating. */
  minSize: number;
  /** Maximum number of wrapped lines. */
  maxLines: number;
  /** Line height as a multiple of font size. */
  lineHeight: number;
  color: string;
}

export interface DateFieldSpec {
  box: PixelBox;
  font: FontRole;
  maxSize: number;
  minSize: number;
  /** "DD" colour; the separator and "MM" use `ink`. */
  dayColor: string;
  ink: string;
}

export interface FlyerTemplateConfig {
  /** Stable identifier, e.g. "january". */
  id: string;
  /** Birthday month this template serves (1-12). */
  month: number;
  /** Bump when coordinates or typography change so cached flyers are regenerated. */
  configVersion: number;
  /** File name inside assets/birthday-templates/ used as the background. */
  cleanAsset: string;
  /** Placeholder version used for measurement only. It must never be rendered. */
  referenceAsset: string | null;
  /** Native pixel size of `cleanAsset`. The renderer refuses images of another size. */
  canvas: { width: number; height: number };
  /** Output width in pixels. Height follows the template aspect ratio. */
  outputWidth: number;
  fonts: Record<FontRole, { file: string; note: string }>;
  photo: {
    /** A point inside the photo opening (the green chroma area of the clean template). */
    seed: { x: number; y: number };
    /** Measured bounds of the opening, native px. Used to validate the calibration. */
    expectedBounds: PixelBox;
    /** Maximum allowed deviation of detected bounds from `expectedBounds` (native px). */
    tolerance: number;
    position: "north" | "centre";
  };
  date: DateFieldSpec;
  name: TextFieldSpec;
  family: TextFieldSpec;
  message: TextFieldSpec;
  /** Composite order, bottom to top. Documentation for maintainers and tests. */
  layerOrder: readonly string[];
}
