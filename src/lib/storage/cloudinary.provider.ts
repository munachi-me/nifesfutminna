import { createHash } from "node:crypto";
import type {
  StorageProvider,
  StorageResourceType,
  StorageUploadInput,
  StorageUploadResult,
  StorageUsage,
  StorageUrlOptions,
  StorageVisibility,
} from "./types";

interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
}

function readConfig(): CloudinaryConfig | null {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  if (!cloudName || !apiKey || !apiSecret) return null;
  return { cloudName, apiKey, apiSecret };
}

/** Cloudinary signature: sorted params joined with & then api_secret, SHA-1. */
export function signCloudinaryParams(params: Record<string, string | number>, apiSecret: string): string {
  const toSign = Object.keys(params)
    .filter((key) => params[key] !== undefined && params[key] !== null && params[key] !== "")
    .sort()
    .map((key) => `${key}=${params[key]}`)
    .join("&");
  return createHash("sha1").update(`${toSign}${apiSecret}`).digest("hex");
}

function resourceTypeFor(mimeType: string): StorageResourceType {
  return mimeType.startsWith("image/") ? "image" : "raw";
}

function deliveryType(visibility: StorageVisibility): "upload" | "private" {
  return visibility === "PUBLIC" ? "upload" : "private";
}

export const cloudinaryProvider: StorageProvider = {
  name: "cloudinary",

  isConfigured() {
    return readConfig() !== null;
  },

  async upload(input: StorageUploadInput): Promise<StorageUploadResult> {
    const config = readConfig();
    if (!config) throw new Error("STORAGE_NOT_CONFIGURED");
    const resourceType = resourceTypeFor(input.mimeType);
    const type = deliveryType(input.visibility);
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = input.folder ?? "nifes";
    const params: Record<string, string | number> = { folder, timestamp, type };
    const signature = signCloudinaryParams(params, config.apiSecret);

    const form = new FormData();
    form.append("file", new Blob([new Uint8Array(input.content)], { type: input.mimeType }), input.name);
    form.append("api_key", config.apiKey);
    form.append("timestamp", String(timestamp));
    form.append("folder", folder);
    form.append("type", type);
    form.append("signature", signature);

    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${resourceType}/upload`,
      { method: "POST", body: form },
    );
    if (!response.ok) {
      throw new Error(`STORAGE_UPLOAD_FAILED:${response.status}`);
    }
    const json = (await response.json()) as {
      public_id: string;
      resource_type: StorageResourceType;
      format?: string;
      secure_url?: string;
      bytes?: number;
    };
    return {
      key: json.public_id,
      resourceType: json.resource_type ?? resourceType,
      format: json.format ?? null,
      secureUrl: input.visibility === "PUBLIC" ? (json.secure_url ?? null) : null,
      sizeBytes: json.bytes ?? input.content.byteLength,
    };
  },

  async delete(key: string, resourceType: StorageResourceType, visibility: StorageVisibility): Promise<void> {
    const config = readConfig();
    if (!config) throw new Error("STORAGE_NOT_CONFIGURED");
    const timestamp = Math.floor(Date.now() / 1000);
    const type = deliveryType(visibility);
    const params = { public_id: key, timestamp, type };
    const form = new FormData();
    form.append("public_id", key);
    form.append("timestamp", String(timestamp));
    form.append("type", type);
    form.append("api_key", config.apiKey);
    form.append("signature", signCloudinaryParams(params, config.apiSecret));
    const response = await fetch(
      `https://api.cloudinary.com/v1_1/${encodeURIComponent(config.cloudName)}/${resourceType}/destroy`,
      { method: "POST", body: form },
    );
    if (!response.ok) throw new Error(`STORAGE_DELETE_FAILED:${response.status}`);
    const json = (await response.json().catch(() => ({}))) as { result?: string };
    if (json.result === "error") throw new Error("STORAGE_DELETE_FAILED");
  },

  publicUrl(
    key: string,
    resourceType: StorageResourceType,
    format?: string | null,
    options: StorageUrlOptions = {},
  ): string {
    const config = readConfig();
    if (!config) return "";
    const suffix = resourceType === "image" ? `.${format ?? "jpg"}` : "";
    // f_auto/q_auto keeps images small without destroying readability. The
    // caller supplies the display dimensions so avatars never fetch originals.
    const width = options.width ?? 1600;
    const height = options.height;
    const crop = options.crop ?? "limit";
    const gravity = options.gravity ? `,g_${options.gravity}` : "";
    const transform = resourceType === "image"
      ? `f_auto,q_auto:good,w_${width}${height ? `,h_${height}` : ""},c_${crop}${gravity}/`
      : "";
    return `https://res.cloudinary.com/${config.cloudName}/${resourceType}/upload/${transform}${key}${suffix}`;
  },

  privateDownloadUrl(key: string, resourceType: StorageResourceType): string {
    const config = readConfig();
    if (!config) return "";
    const timestamp = Math.floor(Date.now() / 1000);
    const params = { public_id: key, timestamp, type: "private" };
    const signature = signCloudinaryParams(params, config.apiSecret);
    return (
      `https://api.cloudinary.com/v1_1/${config.cloudName}/${resourceType}/download` +
      `?public_id=${encodeURIComponent(key)}&type=private&timestamp=${timestamp}` +
      `&api_key=${encodeURIComponent(config.apiKey)}&signature=${signature}`
    );
  },

  async usage(): Promise<StorageUsage> {
    const config = readConfig();
    if (!config) throw new Error("STORAGE_NOT_CONFIGURED");
    const auth = Buffer.from(`${config.apiKey}:${config.apiSecret}`).toString("base64");
    const response = await fetch(`https://api.cloudinary.com/v1_1/${config.cloudName}/usage`, {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (!response.ok) throw new Error(`STORAGE_USAGE_FAILED:${response.status}`);
    const json = (await response.json()) as {
      storage?: { usage?: number };
      bandwidth?: { usage?: number };
      transformations?: { usage?: number };
      credits?: { usage?: number };
    };
    return {
      storageBytes: json.storage?.usage ?? 0,
      bandwidthBytes: json.bandwidth?.usage ?? 0,
      transformations: json.transformations?.usage ?? 0,
      creditsUsed: json.credits?.usage ?? null,
    };
  },
};
