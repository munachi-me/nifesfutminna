export type ImageFit = "cover" | "contain";

export interface ImagePresentation {
  fit: ImageFit;
  position: string;
}

/**
 * Presentation presets for the distinct image roles in the product. Avatars
 * and event cards are intentionally cropped; logos, document previews and
 * full event images keep their complete composition.
 */
export const IMAGE_PRESENTATION = {
  avatar: { fit: "cover", position: "center 28%" },
  portrait: { fit: "cover", position: "center 24%" },
  portraitFull: { fit: "contain", position: "center" },
  logo: { fit: "contain", position: "center" },
  eventCard: { fit: "cover", position: "center" },
  eventDetail: { fit: "contain", position: "center" },
  announcement: { fit: "contain", position: "center" },
  hero: { fit: "cover", position: "center 35%" },
} as const satisfies Record<string, ImagePresentation>;

export function imageFitClass(fit: ImageFit): string {
  return fit === "contain" ? "object-contain" : "object-cover";
}
