-- Separate member-facing notifications from administrative notifications.
CREATE TYPE "NotificationRecipientContext" AS ENUM ('MEMBER', 'ADMIN');

ALTER TABLE "Notification"
  ADD COLUMN "recipientContext" "NotificationRecipientContext" NOT NULL DEFAULT 'MEMBER',
  ADD COLUMN "recipientScopeType" TEXT,
  ADD COLUMN "recipientScopeId" TEXT,
  ADD COLUMN "scopeCampusId" TEXT;

CREATE INDEX "Notification_userId_recipientContext_readAt_idx"
  ON "Notification"("userId", "recipientContext", "readAt");
CREATE INDEX "Notification_recipientContext_scopeCampusId_idx"
  ON "Notification"("recipientContext", "scopeCampusId");

-- Classify historical administrative notifications conservatively. Records
-- whose scope cannot be proven are left SYSTEM-scoped so only the Super
-- Administrator can see them; they are never shown to an ordinary campus admin.
UPDATE "Notification"
SET "recipientContext" = 'ADMIN'
WHERE "link" LIKE '/admin/%'
   OR "title" ~* '^(Forum Head appointment|Unit Head appointment|Forum Head appointment ended|Unit Head appointment ended|Unit announcement executive|Family announcement executive|Announcement executive access removed|DCG facilitator assignment)';

UPDATE "Notification" n
SET "recipientScopeType" = 'UNIT',
    "recipientScopeId" = u."id",
    "scopeCampusId" = u."campusId"
FROM "Unit" u
WHERE n."recipientContext" = 'ADMIN'
  AND n."link" = '/admin/units/' || u."id";

UPDATE "Notification" n
SET "recipientScopeType" = 'FAMILY',
    "recipientScopeId" = f."id",
    "scopeCampusId" = f."campusId"
FROM "CampusFamily" f
WHERE n."recipientContext" = 'ADMIN'
  AND n."link" = '/admin/families/' || f."id";

-- The PrayerRequest table may not exist when this migration is replayed from
-- scratch; its creation migration sorts later. Existing databases still get
-- the classification update.
DO $$
BEGIN
  UPDATE "Notification" n
  SET "recipientScopeType" = 'UNIT',
      "recipientScopeId" = p."assignedUnitId",
      "scopeCampusId" = p."campusId"
  FROM "PrayerRequest" p
  WHERE n."recipientContext" = 'ADMIN'
    AND n."link" = '/admin/prayer-requests/' || p."id"
    AND p."assignedUnitId" IS NOT NULL;
EXCEPTION
  WHEN undefined_table THEN NULL;
END $$;

UPDATE "Notification"
SET "recipientScopeType" = 'SYSTEM'
WHERE "recipientContext" = 'ADMIN'
  AND "recipientScopeType" IS NULL;
