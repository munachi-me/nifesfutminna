-- Serialize position changes per member and per position so concurrent
-- assignments cannot bypass the exclusive-holder or combination rules.
CREATE OR REPLACE FUNCTION nifes_enforce_executive_assignment() RETURNS trigger AS $$
DECLARE
  is_unit BOOLEAN;
  is_campus_main BOOLEAN;
BEGIN
  IF NEW."status"::text <> 'ACTIVE' THEN
    RETURN NEW;
  END IF;

  PERFORM pg_advisory_xact_lock(hashtext('nifes_exec_user:' || NEW."userId"));
  PERFORM pg_advisory_xact_lock(hashtext('nifes_exec_position:' || NEW."positionKey"));

  is_unit := NEW."category"::text IN ('UNIT_HEAD', 'UNIT_EXCO');
  is_campus_main := NEW."countsAsMainHouse" AND NOT is_unit;

  IF NEW."genderEligibility" IS NOT NULL AND EXISTS (
    SELECT 1 FROM "User" u
    WHERE u."id" = NEW."userId" AND (u."gender" IS NULL OR u."gender" <> NEW."genderEligibility")
  ) THEN
    RAISE EXCEPTION 'GENDER_MISMATCH' USING ERRCODE = 'P0001';
  END IF;

  IF is_campus_main THEN
    IF EXISTS (
      SELECT 1 FROM "ExecutiveAssignment"
      WHERE "userId" = NEW."userId" AND "status" = 'ACTIVE'
        AND "countsAsMainHouse" AND "category" NOT IN ('UNIT_HEAD', 'UNIT_EXCO')
        AND "id" <> NEW."id"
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

  IF is_unit THEN
    IF EXISTS (
      SELECT 1 FROM "ExecutiveAssignment"
      WHERE "userId" = NEW."userId" AND "status" = 'ACTIVE'
        AND "countsAsMainHouse" AND "category" NOT IN ('UNIT_HEAD', 'UNIT_EXCO')
        AND "id" <> NEW."id"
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

  IF NEW."category"::text = 'FORUM_HEAD' AND EXISTS (
    SELECT 1 FROM "ExecutiveAssignment"
    WHERE "userId" = NEW."userId" AND "status" = 'ACTIVE'
      AND "category" = 'FORUM_HEAD' AND "id" <> NEW."id"
  ) THEN
    RAISE EXCEPTION 'FORUM_HEAD_LIMIT' USING ERRCODE = 'P0001';
  END IF;

  IF NEW."category"::text IN ('ASSISTANT_BROTHERS_CORD', 'ASSISTANT_SISTERS_CORD') AND EXISTS (
    SELECT 1 FROM "ExecutiveAssignment"
    WHERE "positionKey" = NEW."positionKey" AND "status" = 'ACTIVE' AND "id" <> NEW."id"
  ) THEN
    RAISE EXCEPTION 'POSITION_OCCUPIED' USING ERRCODE = 'P0001';
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
