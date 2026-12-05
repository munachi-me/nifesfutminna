-- The public campus President phone is derived from the active assignment and
-- the President's registered profile phone. No publication-consent column is used.
ALTER TABLE "LeadershipAssignment" DROP COLUMN IF EXISTS "publicPhoneVisible";
