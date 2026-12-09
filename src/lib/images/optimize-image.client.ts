export type ClientImageProfile = "PROFILE_PHOTO" | "CONTENT_IMAGE" | "ATTACHMENT_IMAGE";

const MAX_DIMENSION: Record<ClientImageProfile, number> = {
  PROFILE_PHOTO: 512,
  CONTENT_IMAGE: 1600,
  ATTACHMENT_IMAGE: 2000,
};

const SKIP_BYTES: Record<ClientImageProfile, number> = {
  PROFILE_PHOTO: 240 * 1024,
  CONTENT_IMAGE: 1_200 * 1024,
  ATTACHMENT_IMAGE: 1_500 * 1024,
};

const QUALITY: Record<ClientImageProfile, number> = {
  PROFILE_PHOTO: 0.82,
  CONTENT_IMAGE: 0.8,
  ATTACHMENT_IMAGE: 0.8,
};

type Drawable = ImageBitmap | HTMLImageElement;

function dimensions(image: Drawable): { width: number; height: number } {
  if (image instanceof HTMLImageElement) return { width: image.naturalWidth, height: image.naturalHeight };
  return { width: image.width, height: image.height };
}

function close(image: Drawable) {
  if (image instanceof ImageBitmap) image.close();
}

async function loadImage(file: File): Promise<Drawable | null> {
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch {
      // Fall through to the HTMLImageElement path.
    }
  }
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      URL.revokeObjectURL(url);
      resolve(image);
    };
    image.onerror = () => {
      URL.revokeObjectURL(url);
      resolve(null);
    };
    image.src = url;
  });
}

function replaceExtension(name: string, extension: string): string {
  const base = name.replace(/\.[^.]+$/, "") || "image";
  return `${base}.${extension}`;
}

/**
 * Browser-side resize/compression. It returns the original File whenever the
 * browser cannot decode or encode the image, so the server-side fallback can
 * still validate and optimise it.
 */
export async function optimizeImageFile(file: File, profile: ClientImageProfile): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const maxDimension = MAX_DIMENSION[profile];
  const image = await loadImage(file);
  if (!image) return file;

  try {
    const { width, height } = dimensions(image);
    const needsResize = width > maxDimension || height > maxDimension;
    if (!needsResize && file.size <= SKIP_BYTES[profile]) return file;

    const scale = Math.min(1, maxDimension / width, maxDimension / height);
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.imageSmoothingEnabled = true;
    context.imageSmoothingQuality = "high";
    context.drawImage(image, 0, 0, canvas.width, canvas.height);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", QUALITY[profile]));
    if (!blob || blob.type !== "image/webp" || blob.size >= file.size) return file;

    return new File([blob], replaceExtension(file.name, "webp"), {
      type: "image/webp",
      lastModified: Date.now(),
    });
  } catch {
    return file;
  } finally {
    close(image);
  }
}
