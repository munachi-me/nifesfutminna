-- The PrayerRequest table is created by a later migration. This early
-- migration is kept for databases where the table already existed.
DO $$
BEGIN
  ALTER TABLE "PrayerRequest" ADD COLUMN "phone" TEXT;
EXCEPTION
  WHEN undefined_table THEN NULL;
  WHEN duplicate_column THEN NULL;
END $$;
