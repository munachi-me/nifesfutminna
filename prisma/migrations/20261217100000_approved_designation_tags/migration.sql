-- Approved organisational designations only.
-- Keep assignment records where an approved equivalent exists; remove the
-- generic Campus Exco and Level Cord tags, and merge Sister/Welfare into one.

INSERT INTO "Tag" ("id", "key", "name", "kind", "isActive", "createdAt")
SELECT 'tag_sister_welfare_cord', 'SISTER_WELFARE_CORD', 'Sister & Welfare Cord', 'MAIN_HOUSE', true, now()
WHERE NOT EXISTS (SELECT 1 FROM "Tag" WHERE "key" = 'SISTER_WELFARE_CORD');

-- Merge Sister Cord and Welfare Cord assignments into the combined designation.
INSERT INTO "UserTag" ("id", "userId", "tagId", "campusId", "unitId", "familyId", "dcgGroupId", "assignedById", "effectiveFrom", "effectiveUntil", "createdAt")
SELECT
  md5(random()::text || clock_timestamp()::text || ut."id"),
  ut."userId",
  combined."id",
  ut."campusId",
  ut."unitId",
  ut."familyId",
  ut."dcgGroupId",
  ut."assignedById",
  ut."effectiveFrom",
  ut."effectiveUntil",
  ut."createdAt"
FROM (
  SELECT DISTINCT ON (ut."userId", ut."campusId", ut."unitId", ut."familyId", ut."dcgGroupId")
    ut.*
  FROM "UserTag" ut
  JOIN "Tag" old ON old."id" = ut."tagId"
  WHERE old."key" IN ('SISTERS_CORD', 'WELFARE_CORD')
  ORDER BY ut."userId", ut."campusId", ut."unitId", ut."familyId", ut."dcgGroupId", ut."createdAt" DESC
) ut
CROSS JOIN "Tag" combined
WHERE combined."key" = 'SISTER_WELFARE_CORD'
  AND NOT EXISTS (
    SELECT 1
    FROM "UserTag" existing
    WHERE existing."userId" = ut."userId"
      AND existing."tagId" = combined."id"
      AND existing."campusId" IS NOT DISTINCT FROM ut."campusId"
      AND existing."unitId" IS NOT DISTINCT FROM ut."unitId"
      AND existing."familyId" IS NOT DISTINCT FROM ut."familyId"
      AND existing."dcgGroupId" IS NOT DISTINCT FROM ut."dcgGroupId"
      AND existing."effectiveUntil" IS NULL
  );

UPDATE "Tag" SET "name" = 'Vice President' WHERE "key" = 'VICE_PRESIDENT';
UPDATE "Tag" SET "name" = 'Asst General Secretary' WHERE "key" = 'ASSISTANT_GENERAL_SECRETARY';
UPDATE "Tag" SET "name" = 'Unit Cord' WHERE "key" = 'UNIT_HEAD';
UPDATE "Tag" SET "name" = 'Family LC' WHERE "key" = 'FAMILY_HEAD';
UPDATE "Tag" SET "name" = 'Unit Exco' WHERE "key" = 'UNIT_EXECUTIVE';
UPDATE "Tag" SET "name" = 'Family Exco' WHERE "key" = 'FAMILY_EXECUTIVE';
UPDATE "Tag" SET "name" = 'FYB Cord' WHERE "key" = 'FYB_CORD';
UPDATE "Tag" SET "name" = 'Brothers Cord' WHERE "key" = 'BROTHERS_CORD';

DELETE FROM "UserTag"
WHERE "tagId" IN (
  SELECT "id" FROM "Tag"
  WHERE "key" IN ('SISTERS_CORD', 'WELFARE_CORD', 'CAMPUS_EXCO', 'LEVEL_CORD')
);

DELETE FROM "Tag"
WHERE "key" IN ('SISTERS_CORD', 'WELFARE_CORD', 'CAMPUS_EXCO', 'LEVEL_CORD');

-- Remove every other legacy/custom tag that is not in the approved list.
DELETE FROM "UserTag"
WHERE "tagId" IN (
  SELECT "id" FROM "Tag"
  WHERE "key" NOT IN (
    'PRESIDENT',
    'VICE_PRESIDENT',
    'GENERAL_SECRETARY',
    'ASSISTANT_GENERAL_SECRETARY',
    'FINANCIAL_SECRETARY',
    'TREASURER',
    'SISTER_WELFARE_CORD',
    'BROTHERS_CORD',
    'FYB_CORD',
    'UNIT_HEAD',
    'FAMILY_HEAD',
    'UNIT_EXECUTIVE',
    'FAMILY_EXECUTIVE'
  )
);

DELETE FROM "Tag"
WHERE "key" NOT IN (
  'PRESIDENT',
  'VICE_PRESIDENT',
  'GENERAL_SECRETARY',
  'ASSISTANT_GENERAL_SECRETARY',
  'FINANCIAL_SECRETARY',
  'TREASURER',
  'SISTER_WELFARE_CORD',
  'BROTHERS_CORD',
  'FYB_CORD',
  'UNIT_HEAD',
  'FAMILY_HEAD',
  'UNIT_EXECUTIVE',
  'FAMILY_EXECUTIVE'
);

UPDATE "CampusLeadershipPosition" SET "title" = 'Vice President' WHERE "key" = 'VICE_PRESIDENT';
UPDATE "CampusLeadershipPosition" SET "title" = 'Asst General Secretary' WHERE "key" = 'AGS';
UPDATE "CampusLeadershipPosition" SET "title" = 'Sister & Welfare Cord' WHERE "key" = 'SISTERS_WELFARE_CORD';

UPDATE "Unit" SET "name" = 'Press/Media', "headDesignation" = 'Press/Media Cord' WHERE "key" = 'PRESS_MEDIA';
