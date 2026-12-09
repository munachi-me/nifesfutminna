-- Official executive positions are stored separately from classification.
-- Unit Head and Level Cord titles stay derived from the unit/family record.
ALTER TABLE "UnitMembership" ADD COLUMN "positionTitle" TEXT;
ALTER TABLE "FamilyMembership" ADD COLUMN "positionTitle" TEXT;

-- Classification tags are identification only; they never grant permissions.
INSERT INTO "Tag" ("id", "key", "name", "kind", "createdAt")
VALUES
  (md5(random()::text || clock_timestamp()::text), 'LEVEL_CORD', 'Level Cord', 'CUSTOM'::"TagKind", NOW()),
  (md5(random()::text || clock_timestamp()::text), 'CAMPUS_EXCO', 'Campus Exco', 'CUSTOM'::"TagKind", NOW())
ON CONFLICT ("key") DO UPDATE SET "name" = EXCLUDED."name";

UPDATE "Tag" SET "name" = 'Unit Exco' WHERE "key" = 'UNIT_EXECUTIVE';
UPDATE "Tag" SET "name" = 'Family Exco' WHERE "key" = 'FAMILY_EXECUTIVE';

-- All current Main House position holders are Campus Excos.
INSERT INTO "UserTag" ("id", "userId", "tagId", "campusId", "effectiveFrom")
SELECT md5(random()::text || clock_timestamp()::text), assignment."userId", tag."id", position."campusId", NOW()
FROM "LeadershipAssignment" AS assignment
JOIN "CampusLeadershipPosition" AS position ON position."id" = assignment."positionId"
JOIN "Tag" AS tag ON tag."key" = 'CAMPUS_EXCO'
WHERE (assignment."effectiveUntil" IS NULL OR assignment."effectiveUntil" > NOW())
  AND NOT EXISTS (
    SELECT 1 FROM "UserTag" AS existing
    WHERE existing."userId" = assignment."userId"
      AND existing."tagId" = tag."id"
      AND existing."campusId" = position."campusId"
      AND existing."unitId" IS NULL
      AND existing."familyId" IS NULL
      AND existing."effectiveUntil" IS NULL
  );

-- Unit Heads are Campus Main House Excos. Keep the existing Unit Head tag and
-- add the classification tag scoped to the same campus and unit.
INSERT INTO "UserTag" ("id", "userId", "tagId", "campusId", "unitId", "effectiveFrom")
SELECT md5(random()::text || clock_timestamp()::text), membership."userId", tag."id", unit."campusId", unit."id", NOW()
FROM "UnitMembership" AS membership
JOIN "Unit" AS unit ON unit."id" = membership."unitId"
JOIN "Tag" AS tag ON tag."key" = 'CAMPUS_EXCO'
WHERE membership."role" = 'HEAD'::"UnitMemberRole"
  AND membership."status" = 'ACTIVE'::"MembershipStatus"
  AND NOT EXISTS (
    SELECT 1 FROM "UserTag" AS existing
    WHERE existing."userId" = membership."userId"
      AND existing."tagId" = tag."id"
      AND existing."campusId" = unit."campusId"
      AND existing."unitId" = unit."id"
      AND existing."effectiveUntil" IS NULL
  );

-- Family Heads are Level Cords. The 500L Family Head is also the FYB Cord and
-- a Campus Main House Exco; the same person and family-head record are kept.
INSERT INTO "UserTag" ("id", "userId", "tagId", "campusId", "familyId", "effectiveFrom")
SELECT md5(random()::text || clock_timestamp()::text), term."userId", tag."id", family."campusId", family."id", NOW()
FROM "FamilyHeadTerm" AS term
JOIN "CampusFamily" AS family ON family."id" = term."familyId"
JOIN "Tag" AS tag ON tag."key" = 'LEVEL_CORD'
WHERE term."endedAt" IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM "UserTag" AS existing
    WHERE existing."userId" = term."userId"
      AND existing."tagId" = tag."id"
      AND existing."campusId" = family."campusId"
      AND existing."familyId" = family."id"
      AND existing."effectiveUntil" IS NULL
  );

INSERT INTO "UserTag" ("id", "userId", "tagId", "campusId", "familyId", "effectiveFrom")
SELECT md5(random()::text || clock_timestamp()::text), term."userId", tag."id", family."campusId", family."id", NOW()
FROM "FamilyHeadTerm" AS term
JOIN "CampusFamily" AS family ON family."id" = term."familyId"
JOIN "Tag" AS tag ON tag."key" = 'CAMPUS_EXCO'
WHERE term."endedAt" IS NULL
  AND family."academicLevel" = '500'
  AND NOT EXISTS (
    SELECT 1 FROM "UserTag" AS existing
    WHERE existing."userId" = term."userId"
      AND existing."tagId" = tag."id"
      AND existing."campusId" = family."campusId"
      AND existing."familyId" = family."id"
      AND existing."effectiveUntil" IS NULL
  );
