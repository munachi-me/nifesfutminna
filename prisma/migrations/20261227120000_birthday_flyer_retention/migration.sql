-- 24-hour birthday flyer retention. Expiry is generation time + 24 hours.
ALTER TABLE "BirthdayOccurrence" ADD COLUMN "flyerExpiresAt" TIMESTAMP(3);

-- Existing flyers get an expiry from their generation time so the cleanup job can remove them.
UPDATE "BirthdayOccurrence"
SET "flyerExpiresAt" = COALESCE("generatedAt", CURRENT_TIMESTAMP) + INTERVAL '24 hours'
WHERE "flyerFileId" IS NOT NULL;

CREATE INDEX "BirthdayOccurrence_flyerExpiresAt_idx" ON "BirthdayOccurrence"("flyerExpiresAt");
