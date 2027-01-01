-- Birthday notes with author privacy and next-Nigerian-midnight expiry.
CREATE TYPE "BirthdayNotePrivacy" AS ENUM ('PUBLIC', 'CELEBRANT_ONLY', 'ANONYMOUS');

CREATE TABLE "BirthdayNote" (
    "id" TEXT NOT NULL,
    "recipientId" TEXT NOT NULL,
    "senderId" TEXT NOT NULL,
    "message" VARCHAR(500) NOT NULL,
    "privacy" "BirthdayNotePrivacy" NOT NULL,
    "readAt" TIMESTAMP(3),
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "idempotencyKey" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "BirthdayNote_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BirthdayNote_idempotencyKey_key" ON "BirthdayNote"("idempotencyKey");
CREATE INDEX "BirthdayNote_recipientId_expiresAt_idx" ON "BirthdayNote"("recipientId", "expiresAt");
CREATE INDEX "BirthdayNote_senderId_recipientId_createdAt_idx" ON "BirthdayNote"("senderId", "recipientId", "createdAt");
CREATE INDEX "BirthdayNote_expiresAt_idx" ON "BirthdayNote"("expiresAt");

ALTER TABLE "BirthdayNote" ADD CONSTRAINT "BirthdayNote_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BirthdayNote" ADD CONSTRAINT "BirthdayNote_senderId_fkey" FOREIGN KEY ("senderId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BirthdayNote" ADD CONSTRAINT "BirthdayNote_message_length_check" CHECK (char_length("message") BETWEEN 1 AND 500);
ALTER TABLE "BirthdayNote" ADD CONSTRAINT "BirthdayNote_distinct_members_check" CHECK ("senderId" <> "recipientId");

-- Notification expiry and the link back to the note. A deleted note cascades
-- its notification; expired notes are also hidden before cleanup runs.
ALTER TABLE "Notification" ADD COLUMN "birthdayNoteId" TEXT,
ADD COLUMN "expiresAt" TIMESTAMP(3);

CREATE INDEX "Notification_birthdayNoteId_idx" ON "Notification"("birthdayNoteId");
CREATE INDEX "Notification_expiresAt_idx" ON "Notification"("expiresAt");

ALTER TABLE "Notification" ADD CONSTRAINT "Notification_birthdayNoteId_fkey" FOREIGN KEY ("birthdayNoteId") REFERENCES "BirthdayNote"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Migrate existing flyer expiry from generation + 24h to the next Lagos
-- midnight. The timestamp column stores UTC without a zone, so convert through
-- Lagos explicitly rather than relying on the migration server's timezone.
UPDATE "BirthdayOccurrence"
SET "flyerExpiresAt" = (
    (
        (
            (("generatedAt" AT TIME ZONE 'UTC') AT TIME ZONE 'Africa/Lagos')::date + 1
        )::timestamp AT TIME ZONE 'Africa/Lagos'
    ) AT TIME ZONE 'UTC'
)
WHERE "flyerFileId" IS NOT NULL
  AND "generatedAt" IS NOT NULL;
