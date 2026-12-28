import type { FlyerTemplateConfig } from "../template-config";

/**
 * January birthday flyer.
 *
 * Measured from the supplied images (native 2611 x 3264 px):
 * - `january.png` is the CLEAN background that is actually rendered.
 * - `january-reference.png` carries placeholder text and was used only to
 *   locate the dynamic fields. It is never used as a background.
 *
 * Fonts: the design calls for Fixture Condensed for the date and name. The
 * licensed Fixture file is not available, so the SIL Open Font License
 * Barlow Condensed SemiBold is bundled as the closest licensed stand-in.
 * Replace `fonts.display.file` with the licensed Fixture Condensed file when
 * it is supplied, then re-check the measured boxes because the metrics differ.
 */
const PINK = "#e91e63";
const INK = "#000000";

export const JANUARY_TEMPLATE: FlyerTemplateConfig = {
  id: "january",
  month: 1,
  configVersion: 1,
  cleanAsset: "january.png",
  referenceAsset: "january-reference.png",
  canvas: { width: 2611, height: 3264 },
  outputWidth: 1080,
  fonts: {
    display: {
      file: "BarlowCondensed-SemiBold.ttf",
      note: "Licensed stand-in for Fixture Condensed (SIL OFL). Replace when the licensed Fixture file is supplied.",
    },
    family: { file: "Poppins-Bold.ttf", note: "Poppins Bold 700 for the family name." },
    body: { file: "Poppins-Regular.ttf", note: "Poppins Regular 400 for the birthday message." },
  },
  photo: {
    // Green chroma-key opening inside the gold frame, measured by flood fill.
    seed: { x: 1305, y: 1100 },
    expectedBounds: { x: 941, y: 879, width: 728, height: 963 },
    // Allows for the anti-aliased green-to-gold fringe included by the mask.
    tolerance: 16,
    position: "north",
  },
  date: {
    // Top-right "DD•MM" slot in the reference.
    box: { x: 2215, y: 163, width: 196, height: 98 },
    font: "display",
    maxSize: 130,
    minSize: 52,
    dayColor: PINK,
    ink: INK,
  },
  name: {
    // Full name line, centred under the frame.
    box: { x: 853, y: 2238, width: 895, height: 173 },
    font: "display",
    maxSize: 150,
    minSize: 56,
    maxLines: 2,
    lineHeight: 1.02,
    color: INK,
  },
  family: {
    box: { x: 933, y: 2462, width: 741, height: 60 },
    font: "family",
    maxSize: 84,
    minSize: 34,
    maxLines: 1,
    lineHeight: 1,
    color: PINK,
  },
  message: {
    // Inside the rounded rectangle (outline at x 457-2149, y 2635-2993),
    // inset clear of the 3 px stroke. Size tracks the tagline cap height (~35 px).
    box: { x: 500, y: 2668, width: 1606, height: 290 },
    font: "body",
    maxSize: 50,
    minSize: 34,
    maxLines: 5,
    lineHeight: 1.4,
    color: INK,
  },
  layerOrder: [
    "clean template (logo, white background, ribbons, gold frame, heading, rounded rectangle, tagline)",
    "celebrant photo, masked to the frame opening only",
    "text: date, name, family name, birthday message",
  ],
};
