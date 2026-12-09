import sharp from "sharp";

export type ImageOptimizationProfile = "PROFILE_PHOTO" | "CONTENT_IMAGE" | "ATTACHMENT_IMAGE";

export interface ImageOptimizationResult {
  content: Buffer;
  mimeType: string;
  fileName: string;
  optimized: boolean;
  width: number | null;
  height: number | null;
}

const PROFILES: Record<ImageOptimizationProfile, { maxDimension: number; skipBytes: number; quality: number }> = {
  PROFILE_PHOTO: { maxDimension: 512, skipBytes: 240 * 1024, quality: 82 },
  CONTENT_IMAGE: { maxDimension: 1600, skipBytes: 1_200 * 1024, quality: 80 },
  ATTACHMENT_IMAGE: { maxDimension: 2000, skipBytes: 1_500 * 1024, quality: 80 },
};

export function imageOptimizationProfile(category: string): ImageOptimizationProfile {
  if (category === "PROFILE_PHOTO") return "PROFILE_PHOTO";
  if (category === "ANNOUNCEMENT_ATTACHMENT" || category === "PROGRAM_ATTACHMENT") return "ATTACHMENT_IMAGE";
  return "CONTENT_IMAGE";
}

function replaceExtension(fileName: string, extension: string): string {
  const base = fileName.replace(/\.[^.]+$/, "") || "image";
  return `${base}.${extension}`;
}

/**
 * Compress and resize an image before it reaches Cloudinary. PDFs and other
 * documents pass through untouched. If sharp cannot read the file, the
 * original bytes are returned so the upload can still be validated and stored.
 */
export async function optimizeImageBuffer(params: {
  content: Buffer;
  mimeType: string;
  fileName: string;
  profile: ImageOptimizationProfile;
}): Promise<ImageOptimizationResult> {
  const original: ImageOptimizationResult = {
    content: params.content,
    mimeType: params.mimeType,
    fileName: params.fileName,
    optimized: false,
    width: null,
    height: null,
  };
  if (!params.mimeType.startsWith("image/")) return original;

  const profile = PROFILES[params.profile];
  try {
    const image = sharp(params.content, { failOn: "none" }).rotate();
    const metadata = await image.metadata();
    const width = metadata.width ?? null;
    const height = metadata.height ?? null;
    const needsResize = Boolean(width && height && (width > profile.maxDimension || height > profile.maxDimension));
    const needsOrientationFix = (metadata.orientation ?? 1) !== 1;
    const alreadySmallEnough = !needsResize && !needsOrientationFix && params.content.byteLength <= profile.skipBytes;

    if (alreadySmallEnough) {
      return { ...original, width, height };
    }

    const output = await image
      .resize({
        width: profile.maxDimension,
        height: profile.maxDimension,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: profile.quality, effort: 4 })
      .toBuffer();

    if (output.byteLength >= params.content.byteLength && !needsResize && !needsOrientationFix) {
      return { ...original, width, height };
    }

    const outputMetadata = await sharp(output).metadata();
    return {
      content: output,
      mimeType: "image/webp",
      fileName: replaceExtension(params.fileName, "webp"),
      optimized: true,
      width: outputMetadata.width ?? width,
      height: outputMetadata.height ?? height,
    };
  } catch {
    return original;
  }
}
