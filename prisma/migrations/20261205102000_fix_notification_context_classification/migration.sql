-- Correct the first-pass heuristic: member-facing decision notifications such
-- as "Unit application approved" must not become ADMIN notifications.
UPDATE "Notification"
SET "recipientContext" = 'MEMBER',
    "recipientScopeType" = NULL,
    "recipientScopeId" = NULL,
    "scopeCampusId" = NULL
WHERE NOT (
  "link" LIKE '/admin/%'
  OR "title" ~* '^(Forum Head appointment|Unit Head appointment|Forum Head appointment ended|Unit Head appointment ended|Unit announcement executive|Family announcement executive|Announcement executive access removed|DCG facilitator assignment)'
);

UPDATE "Notification"
SET "recipientContext" = 'ADMIN',
    "recipientScopeType" = NULL,
    "recipientScopeId" = NULL,
    "scopeCampusId" = NULL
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
