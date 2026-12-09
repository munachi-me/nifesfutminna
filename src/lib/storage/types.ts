export type StorageVisibility = "PUBLIC" | "PRIVATE";

export type StorageResourceType = "image" | "raw";

export interface StorageUploadInput {
  name: string;
  mimeType: string;
  content: Buffer;
  visibility: StorageVisibility;
  category: string;
  folder?: string;
}

export interface StorageUploadResult {
  key: string;
  resourceType: StorageResourceType;
  format: string | null;
  secureUrl: string | null;
  sizeBytes: number;
}

export interface StorageUrlOptions {
  width?: number;
  height?: number;
  crop?: "limit" | "fill";
  gravity?: "auto" | "face";
}

export interface StorageUsage {
  storageBytes: number;
  bandwidthBytes: number;
  transformations: number;
  creditsUsed: number | null;
}

/** Provider-independent contract. Swapping Cloudinary must not touch business logic. */
export interface StorageProvider {
  readonly name: string;
  isConfigured(): boolean;
  upload(input: StorageUploadInput): Promise<StorageUploadResult>;
  delete(key: string, resourceType: StorageResourceType, visibility: StorageVisibility): Promise<void>;
  publicUrl(
    key: string,
    resourceType: StorageResourceType,
    format?: string | null,
    options?: StorageUrlOptions,
  ): string;
  privateDownloadUrl(key: string, resourceType: StorageResourceType): string;
  usage(): Promise<StorageUsage>;
}
