-- Public phone publication is opt-in per leadership assignment.
-- Existing and new assignments default to false, so no phone is exposed until
-- an authorised campus administrator explicitly enables it.
ALTER TABLE "LeadershipAssignment"
ADD COLUMN "publicPhoneVisible" BOOLEAN NOT NULL DEFAULT false;
