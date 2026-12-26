-- Add stable idempotency keys for global event/history records.
-- Nullable columns keep every existing row valid; unique indexes only constrain
-- callers that explicitly supply a logical event key.

ALTER TABLE "AuditLog" ADD COLUMN "idempotencyKey" TEXT;
CREATE UNIQUE INDEX "AuditLog_idempotencyKey_key" ON "AuditLog"("idempotencyKey");

ALTER TABLE "AdminAlert" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "AdminAlert_dedupeKey_key" ON "AdminAlert"("dedupeKey");

ALTER TABLE "StorageUsageSnapshot" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "StorageUsageSnapshot_dedupeKey_key" ON "StorageUsageSnapshot"("dedupeKey");
