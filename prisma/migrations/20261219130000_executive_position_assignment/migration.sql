-- Structured executive position classification and assignment ledger.
-- Existing operational assignment tables are preserved; rows are backfilled
-- into the ledger without deleting or rewriting historical records.

CREATE TYPE "ExecutiveCategory" AS ENUM (
  'MAIN_HOUSE',
  'UNIT_HEAD',
  'UNIT_EXCO',
  'FORUM_HEAD',
  'FORUM_EXCO',
  'ASSISTANT_BROTHERS_CORD',
  'ASSISTANT_SISTERS_CORD'
);

CREATE TYPE "ExecutiveAssignmentStatus" AS ENUM ('ACTIVE', 'ENDED');

CREATE TYPE "ExecutiveAssignmentSource" AS ENUM (
  'CAMPUS_LEADERSHIP',
  'UNIT_MEMBERSHIP',
  'FAMILY_HEAD_TERM',
  'FAMILY_MEMBERSHIP',
  'ASSISTANT_CORD'
);

ALTER TYPE "TagKind" ADD VALUE IF NOT EXISTS 'UNIT_EXCO';
ALTER TYPE "TagKind" ADD VALUE IF NOT EXISTS 'FAMILY_EXCO';
ALTER TYPE "TagKind" ADD VALUE IF NOT EXISTS 'ASSISTANT_CORD';

ALTER TABLE "CampusLeadershipPosition"
  ADD COLUMN "category" "ExecutiveCategory" NOT NULL DEFAULT 'MAIN_HOUSE',
  ADD COLUMN "countsAsMainHouse" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "genderEligibility" "Gender";

ALTER TABLE "Unit"
  ADD COLUMN "headCategory" "ExecutiveCategory" NOT NULL DEFAULT 'UNIT_HEAD',
  ADD COLUMN "headCountsAsMainHouse" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "UnitMembership"
  ADD COLUMN "positionCategory" "ExecutiveCategory";

ALTER TABLE "CampusFamily"
  ADD COLUMN "headCategory" "ExecutiveCategory" NOT NULL DEFAULT 'FORUM_HEAD';

ALTER TABLE "FamilyMembership"
  ADD COLUMN "positionCategory" "ExecutiveCategory";

ALTER TABLE "FamilyHeadTerm"
  ADD COLUMN "category" "ExecutiveCategory" NOT NULL DEFAULT 'FORUM_HEAD';

CREATE TABLE "ExecutiveAssignment" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "category" "ExecutiveCategory" NOT NULL,
  "title" TEXT NOT NULL,
  "campusId" TEXT NOT NULL,
  "unitId" TEXT,
  "familyId" TEXT,
  "positionKey" TEXT NOT NULL,
  "countsAsMainHouse" BOOLEAN NOT NULL DEFAULT false,
  "isUnitHead" BOOLEAN NOT NULL DEFAULT false,
  "isUnitExco" BOOLEAN NOT NULL DEFAULT false,
  "isForumHead" BOOLEAN NOT NULL DEFAULT false,
  "isForumExco" BOOLEAN NOT NULL DEFAULT false,
  "isAssistantCord" BOOLEAN NOT NULL DEFAULT false,
  "genderEligibility" "Gender",
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endedAt" TIMESTAMP(3),
  "status" "ExecutiveAssignmentStatus" NOT NULL DEFAULT 'ACTIVE',
  "assignedById" TEXT,
  "reason" TEXT,
  "sourceType" "ExecutiveAssignmentSource" NOT NULL,
  "sourceId" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "ExecutiveAssignment_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ExecutiveAssignment_userId_status_idx" ON "ExecutiveAssignment"("userId", "status");
CREATE INDEX "ExecutiveAssignment_campusId_status_idx" ON "ExecutiveAssignment"("campusId", "status");
CREATE INDEX "ExecutiveAssignment_unitId_status_idx" ON "ExecutiveAssignment"("unitId", "status");
CREATE INDEX "ExecutiveAssignment_familyId_status_idx" ON "ExecutiveAssignment"("familyId", "status");
CREATE INDEX "ExecutiveAssignment_sourceType_sourceId_idx" ON "ExecutiveAssignment"("sourceType", "sourceId");
CREATE INDEX "ExecutiveAssignment_positionKey_status_idx" ON "ExecutiveAssignment"("positionKey", "status");

ALTER TABLE "ExecutiveAssignment"
  ADD CONSTRAINT "ExecutiveAssignment_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ExecutiveAssignment_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ExecutiveAssignment_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ExecutiveAssignment_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "CampusFamily"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT "ExecutiveAssignment_assignedById_fkey" FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Backfill current campus Main House assignments.
INSERT INTO "ExecutiveAssignment" (
  "id", "userId", "category", "title", "campusId", "unitId", "familyId", "positionKey",
  "countsAsMainHouse", "isUnitHead", "isUnitExco", "isForumHead", "isForumExco", "isAssistantCord",
  "genderEligibility", "startedAt", "endedAt", "status", "assignedById", "reason", "sourceType", "sourceId",
  "createdAt", "updatedAt"
)
SELECT
  'ea_' || replace(gen_random_uuid()::text, '-', ''),
  la."userId", p."category", p."title", p."campusId", NULL, NULL, 'CAMPUS:' || p."key",
  p."countsAsMainHouse", false, false, false, false, false,
  p."genderEligibility", la."effectiveFrom", NULL, 'ACTIVE', la."appointedById", la."notes",
  'CAMPUS_LEADERSHIP', la."id", now(), now()
FROM "LeadershipAssignment" la
JOIN "CampusLeadershipPosition" p ON p."id" = la."positionId"
WHERE la."effectiveUntil" IS NULL OR la."effectiveUntil" > now();

-- Backfill active unit heads and unit executives.
INSERT INTO "ExecutiveAssignment" (
  "id", "userId", "category", "title", "campusId", "unitId", "familyId", "positionKey",
  "countsAsMainHouse", "isUnitHead", "isUnitExco", "isForumHead", "isForumExco", "isAssistantCord",
  "genderEligibility", "startedAt", "endedAt", "status", "assignedById", "reason", "sourceType", "sourceId",
  "createdAt", "updatedAt"
)
SELECT
  'ea_' || replace(gen_random_uuid()::text, '-', ''),
  um."userId",
  CASE WHEN um."role" = 'HEAD' THEN 'UNIT_HEAD'::"ExecutiveCategory" ELSE 'UNIT_EXCO'::"ExecutiveCategory" END,
  CASE WHEN um."role" = 'HEAD' THEN u."headDesignation" ELSE COALESCE(NULLIF(um."positionTitle", ''), u."name" || ' Unit Exco') END,
  u."campusId", um."unitId", NULL,
  CASE WHEN um."role" = 'HEAD' THEN 'UNIT_HEAD:' || u."id" ELSE 'UNIT_EXCO:' || u."id" END,
  CASE WHEN um."role" = 'HEAD' THEN u."headCountsAsMainHouse" ELSE false END,
  um."role" = 'HEAD', um."role" = 'EXECUTIVE', false, false, false,
  NULL, um."joinedAt", NULL, 'ACTIVE', NULL, NULL,
  'UNIT_MEMBERSHIP', um."id", now(), now()
FROM "UnitMembership" um
JOIN "Unit" u ON u."id" = um."unitId"
WHERE um."status" = 'ACTIVE' AND um."role" IN ('HEAD', 'EXECUTIVE');

-- Backfill active Family LCs / Forum Heads.
INSERT INTO "ExecutiveAssignment" (
  "id", "userId", "category", "title", "campusId", "unitId", "familyId", "positionKey",
  "countsAsMainHouse", "isUnitHead", "isUnitExco", "isForumHead", "isForumExco", "isAssistantCord",
  "genderEligibility", "startedAt", "endedAt", "status", "assignedById", "reason", "sourceType", "sourceId",
  "createdAt", "updatedAt"
)
SELECT
  'ea_' || replace(gen_random_uuid()::text, '-', ''),
  fht."userId", f."headCategory", fi."name" || ' Family LC', f."campusId", NULL, fht."familyId",
  'FAMILY_HEAD:' || f."id", false, false, false, true, false, false,
  NULL, fht."startedAt", NULL, 'ACTIVE', fht."appointedById", NULL,
  'FAMILY_HEAD_TERM', fht."id", now(), now()
FROM "FamilyHeadTerm" fht
JOIN "CampusFamily" f ON f."id" = fht."familyId"
JOIN "FamilyIdentity" fi ON fi."id" = f."familyIdentityId"
WHERE fht."endedAt" IS NULL;

-- Backfill active forum/family executives. Family Head memberships are already
-- represented by FamilyHeadTerm and are not duplicated here.
INSERT INTO "ExecutiveAssignment" (
  "id", "userId", "category", "title", "campusId", "unitId", "familyId", "positionKey",
  "countsAsMainHouse", "isUnitHead", "isUnitExco", "isForumHead", "isForumExco", "isAssistantCord",
  "genderEligibility", "startedAt", "endedAt", "status", "assignedById", "reason", "sourceType", "sourceId",
  "createdAt", "updatedAt"
)
SELECT
  'ea_' || replace(gen_random_uuid()::text, '-', ''),
  fm."userId", COALESCE(fm."positionCategory", 'FORUM_EXCO'::"ExecutiveCategory"),
  COALESCE(NULLIF(fm."positionTitle", ''), fi."name" || ' Family Exco'),
  f."campusId", NULL, fm."familyId", 'FAMILY_EXCO:' || f."id",
  false, false, false, false, true, false,
  NULL, fm."joinedAt", NULL, 'ACTIVE', NULL, NULL,
  'FAMILY_MEMBERSHIP', fm."id", now(), now()
FROM "FamilyMembership" fm
JOIN "CampusFamily" f ON f."id" = fm."familyId"
JOIN "FamilyIdentity" fi ON fi."id" = f."familyIdentityId"
WHERE fm."status" = 'ACTIVE' AND fm."role" = 'EXECUTIVE';

-- Concurrency and integrity guard. Existing conflicts are intentionally not
-- deleted by this migration; the trigger only prevents new conflicts.
CREATE OR REPLACE FUNCTION nifes_enforce_executive_assignment() RETURNS trigger AS $$
BEGIN
  IF NEW."status"::text <> 'ACTIVE' THEN
    RETURN NEW;
  END IF;

  IF NEW."countsAsMainHouse" THEN
    IF EXISTS (
      SELECT 1 FROM "ExecutiveAssignment"
      WHERE "userId" = NEW."userId" AND "status" = 'ACTIVE' AND "countsAsMainHouse" AND "id" <> NEW."id"
    ) THEN
      RAISE EXCEPTION 'MAIN_HOUSE_LIMIT' USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "ExecutiveAssignment"
      WHERE "userId" = NEW."userId" AND "status" = 'ACTIVE'
        AND "category" IN ('UNIT_HEAD', 'UNIT_EXCO') AND "id" <> NEW."id"
    ) THEN
      RAISE EXCEPTION 'MAIN_HOUSE_UNIT_CONFLICT' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  IF NEW."category"::text IN ('UNIT_HEAD', 'UNIT_EXCO') THEN
    IF EXISTS (
      SELECT 1 FROM "ExecutiveAssignment"
      WHERE "userId" = NEW."userId" AND "status" = 'ACTIVE' AND "countsAsMainHouse" AND "id" <> NEW."id"
    ) THEN
      RAISE EXCEPTION 'MAIN_HOUSE_UNIT_CONFLICT' USING ERRCODE = 'P0001';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "ExecutiveAssignment"
      WHERE "userId" = NEW."userId" AND "status" = 'ACTIVE'
        AND "category" IN ('UNIT_HEAD', 'UNIT_EXCO') AND "id" <> NEW."id"
    ) THEN
      RAISE EXCEPTION 'UNIT_LIMIT' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "ExecutiveAssignment_enforce_rules"
BEFORE INSERT OR UPDATE ON "ExecutiveAssignment"
FOR EACH ROW EXECUTE FUNCTION nifes_enforce_executive_assignment();
