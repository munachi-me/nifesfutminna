-- Keep the newest open session when historical duplicates exist, then enforce
-- one active attendance session per program at the database level.
WITH ranked AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "programId"
    ORDER BY "createdAt" DESC, "id" DESC
  ) AS row_number
  FROM "AttendanceSession"
  WHERE "status" = 'OPEN'
)
UPDATE "AttendanceSession" session
SET "status" = 'CLOSED', "closedAt" = NOW()
FROM ranked
WHERE session."id" = ranked."id"
  AND ranked.row_number > 1;

CREATE UNIQUE INDEX "AttendanceSession_one_open_per_program"
  ON "AttendanceSession"("programId")
  WHERE "status" = 'OPEN';
