-- Member identity is the User.id. Campus is an organisational attribute and
-- must never participate in uniqueness. Normalise legacy email casing only
-- where it is unambiguous, then enforce case-insensitive email uniqueness.

UPDATE "User" AS u
SET "email" = lower(btrim(u."email"))
WHERE u."email" <> lower(btrim(u."email"))
  AND NOT EXISTS (
    SELECT 1
    FROM "User" AS other
    WHERE other."id" <> u."id"
      AND lower(btrim(other."email")) = lower(btrim(u."email"))
  );

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "User"
    GROUP BY lower(btrim("email"))
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION 'Duplicate member emails differ only by case or whitespace. Resolve them manually before applying this migration.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS "User_email_normalized_key"
  ON "User" (lower(btrim("email")));
