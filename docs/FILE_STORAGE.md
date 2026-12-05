# File Storage (Google Drive)

- Dedicated NIFES-controlled Drive account/shared drive; users never need Google accounts. Validate the service-account/shared-drive model and quotas before production (service accounts cannot own files in a personal My Drive — must be confirmed, see DECISIONS.md).
- Upload pipeline (`src/modules/files/files.service.ts`): client pre-validation → server revalidation (type, MIME, extension, size, ownership) → no audio/video ever → PDFs may exceed 1 MB (25 MB default cap; per-type limits configurable in `FILE_LIMITS`) → backend uploads via service-account JWT to Drive → PostgreSQL stores Drive file ID, owner, category, scope, visibility, MIME, size, status → access enforced by the app.
- Private files stay private in Drive and are streamed only through `/api/files/[fileId]` after `canAccessFile()` authorization (owner or scoped `files:read.private`). Quarantined files are never served. Public access only when explicitly designated.
- Drive URLs, OAuth tokens and credentials are never exposed to the browser. FileAccessAudit records granted/denied access.
- DB backups do NOT back up file contents; a separate Drive deletion-recovery and inventory policy is required (open item).
