-- Family identity no longer carries the academic level. Each campus group owns
-- its current level so GK and Bosso can promote independently.
ALTER TABLE "CampusFamily" ADD COLUMN "academicLevel" TEXT;
UPDATE "CampusFamily" AS cf
SET "academicLevel" = fi."level"
FROM "FamilyIdentity" AS fi
WHERE cf."familyIdentityId" = fi."id";
ALTER TABLE "CampusFamily" ALTER COLUMN "academicLevel" SET NOT NULL;
ALTER TABLE "FamilyIdentity" DROP COLUMN "level";
DROP INDEX IF EXISTS "CampusFamily_campusId_idx";
CREATE INDEX "CampusFamily_campusId_academicLevel_idx" ON "CampusFamily"("campusId", "academicLevel");
