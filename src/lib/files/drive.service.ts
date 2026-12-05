/**
 * Google Drive storage backend (spec 9). Files are uploaded by the backend
 * to a dedicated NIFES Drive location; private Drive URLs/OAuth tokens are
 * never exposed to clients. Validate the shared-drive strategy and quotas
 * before production (open decision, spec 17).
 */
export interface DriveUploadInput {
  name: string;
  mimeType: string;
  content: Buffer;
  folderId?: string;
}

export interface DriveUploadResult {
  driveFileId: string;
  sizeBytes: number;
}

export function isDriveConfigured(): boolean {
  return Boolean(process.env.GOOGLE_DRIVE_CLIENT_EMAIL && process.env.GOOGLE_DRIVE_PRIVATE_KEY);
}

export async function uploadToDrive(input: DriveUploadInput): Promise<DriveUploadResult> {
  if (!isDriveConfigured()) {
    throw new Error("DRIVE_NOT_CONFIGURED");
  }
  const clientEmail = process.env.GOOGLE_DRIVE_CLIENT_EMAIL!;
  const privateKey = (process.env.GOOGLE_DRIVE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  const scope = "https://www.googleapis.com/auth/drive.file";
  const now = Math.floor(Date.now() / 1000);
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({ iss: clientEmail, scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }),
  ).toString("base64url");
  const { createSign } = await import("node:crypto");
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  signer.end();
  const signature = signer.sign(privateKey).toString("base64url");
  const assertion = `${header}.${claim}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });
  if (!tokenRes.ok) throw new Error(`DRIVE_TOKEN_FAILED:${tokenRes.status}`);
  const { access_token } = (await tokenRes.json()) as { access_token: string };

  const boundary = "nifes-upload-" + Date.now();
  const metadata = JSON.stringify({ name: input.name, parents: input.folderId ? [input.folderId] : undefined });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n`),
    Buffer.from(`--${boundary}\r\nContent-Type: ${input.mimeType}\r\n\r\n`),
    input.content,
    Buffer.from(`\r\n--${boundary}--`),
  ]);
  const upRes = await fetch("https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true", {
    method: "POST",
    headers: { Authorization: `Bearer ${access_token}`, "Content-Type": `multipart/related; boundary=${boundary}` },
    body: new Uint8Array(body),
  });
  if (!upRes.ok) throw new Error(`DRIVE_UPLOAD_FAILED:${upRes.status}`);
  const json = (await upRes.json()) as { id: string; size?: string };
  return { driveFileId: json.id, sizeBytes: input.content.byteLength };
}

/** Backend-streamed retrieval for authorized private files only. */
export async function fetchDriveContent(driveFileId: string): Promise<Response> {
  if (!isDriveConfigured()) throw new Error("DRIVE_NOT_CONFIGURED");
  const clientEmail = process.env.GOOGLE_DRIVE_CLIENT_EMAIL!;
  const privateKey = (process.env.GOOGLE_DRIVE_PRIVATE_KEY || "").replace(/\\n/g, "\n");
  const now = Math.floor(Date.now() / 1000);
  const { createSign } = await import("node:crypto");
  const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
  const claim = Buffer.from(
    JSON.stringify({ iss: clientEmail, scope: "https://www.googleapis.com/auth/drive.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }),
  ).toString("base64url");
  const signer = createSign("RSA-SHA256");
  signer.update(`${header}.${claim}`);
  signer.end();
  const assertion = `${header}.${claim}.${signer.sign(privateKey).toString("base64url")}`;
  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!tokenRes.ok) throw new Error("DRIVE_TOKEN_FAILED");
  const { access_token } = (await tokenRes.json()) as { access_token: string };
  return fetch(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(driveFileId)}?alt=media&supportsAllDrives=true`, {
    headers: { Authorization: `Bearer ${access_token}` },
  });
}
