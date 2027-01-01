-- Compatibility marker for the flyer-retention migration that was applied to
-- production under its original timestamp. The schema change itself is owned by
-- 20261227120000_birthday_flyer_retention, so a fresh database must not repeat
-- the ALTER TABLE here. Keep this file as a no-op to reconcile history.
SELECT 1;
