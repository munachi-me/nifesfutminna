# File storage (Cloudinary)

Cloudinary is the selected storage and media-delivery provider. Google Drive is removed. Credentials are read only on the server.

## Configuration

```env
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
MAX_IMAGE_MB=5
MAX_PDF_MB=25
MAX_DOC_MB=15
```

Never prefix these with `NEXT_PUBLIC_`. The Cloudinary API secret must never reach the browser.

## Architecture

- `src/lib/storage/storage.interface.ts` — provider-independent upload/delete/signed-URL contract.
- `src/lib/storage/cloudinary.provider.ts` — Cloudinary implementation and server-side configuration.
- `src/lib/storage/index.ts` — MIME type, size, category and magic-byte validation.
- `src/lib/images/optimize-image.ts` — server-side Sharp optimisation profiles for profile photos and content images.
- `src/lib/images/optimize-image.client.ts` — browser-side canvas optimisation before upload.
- `src/modules/files/files.service.ts` — ownership, metadata, audit, private access and usage monitoring.
- `src/lib/files/file-access.rules.ts` — pure access decision for private files.
- `src/app/api/files/[fileId]/route.ts` — authenticated streaming for private files.

## Validation

- Images: JPEG, PNG, WebP, GIF. Images are compressed and resized with Sharp on the server after the browser has made a best-effort optimisation pass. Profile photos become WebP at up to 512 px; content images become WebP at up to 1600 px. The original is only kept when optimisation would make it larger.
- The client upload cap is 5 MB (`MAX_IMAGE_MB=5`), enforced before upload and again on the server. PDFs are not subject to a universal 1 MB cap.
- Documents: PDF and selected office/document MIME types.
- Audio and video are rejected.
- Empty files are rejected.
- Limits are configurable per category. PDFs may exceed 1 MB; there is no universal 1 MB cap.
- File names and MIME types are validated before upload, and image/PDF/DOC signatures are checked against the actual bytes so a spoofed MIME header is rejected.

## Public, member and private files

Public announcement images are delivered from Cloudinary. Private attachments are never sent to the browser as provider URLs; `/api/files/[fileId]` checks the actor, then streams the file. When a private file belongs to an announcement or program, the route additionally checks that the member is in the published announcement audience or program scope. Draft and archived content stays restricted to administrators.

- Public files may use delivery URLs and are appropriate for public announcements, program images and similar content.
- Private files are never returned as raw provider URLs. They are fetched through `/api/files/[fileId]`, which authenticates the actor, checks `canAccessFile()` and streams the asset.
- Profile photos are public member-facing identifiers. `/api/members/[userId]/photo` serves the current profile photo, including legacy private `PROFILE_PHOTO` rows, but refuses non-profile files, quarantined files and inactive accounts.
- Private file access is audited in `FileAccessAudit`.
- Signed URLs are issued only through the storage interface when a provider requires them.

## Metadata and audit

`StoredFile` stores provider, storage key, resource type, format, secure URL, owner/uploader, category and visibility. Upload and delete operations create audit records. `StorageUsageSnapshot` records provider usage for monitoring.

## Cost note

Cloudinary's free plan provides 25 monthly shared credits across storage, bandwidth and transformations. Do not treat it as 25 GB of guaranteed storage. Avoid unnecessary transformations and preserve document readability.

## Tests

`tests/unit/storage.test.ts` covers MIME validation, magic-byte checks, PDF size allowance, audio/video rejection and configurable limits. `tests/unit/file-access.test.ts` covers private access, owner access, scope and quarantine.
