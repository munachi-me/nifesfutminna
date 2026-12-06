export interface AttachmentSummary {
  id: string;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
}

/** Keep storage keys and provider URLs on the server; only metadata reaches the client. */
export function attachmentSummaries(
  files: ReadonlyArray<{ id: string; originalName: string; mimeType: string; sizeBytes: number }>,
): AttachmentSummary[] {
  return files.map(({ id, originalName, mimeType, sizeBytes }) => ({ id, originalName, mimeType, sizeBytes }));
}
