-- Unified programme sessions, audience scope and cross-campus attendance.

CREATE TYPE "ProgramSessionStatus" AS ENUM ('SCHEDULED', 'ONGOING', 'COMPLETED', 'CANCELLED');
ALTER TYPE "ProgramScope" ADD VALUE 'BOTH_CAMPUSES';

ALTER TABLE "AttendanceSession"
  ADD COLUMN "campusId" TEXT,
  ADD COLUMN "programSessionId" TEXT;

ALTER TABLE "Program"
  ADD COLUMN "attendanceEnabled" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "audience" "AnnouncementAudience" NOT NULL DEFAULT 'ALL_MEMBERS';

UPDATE "Program"
SET "audience" = CASE "scope"::text
  WHEN 'CAMPUS' THEN 'CAMPUS'::"AnnouncementAudience"
  WHEN 'UNIT' THEN 'UNIT'::"AnnouncementAudience"
  WHEN 'FAMILY' THEN 'FAMILY'::"AnnouncementAudience"
  WHEN 'DCG' THEN 'DCG'::"AnnouncementAudience"
  ELSE 'ALL_MEMBERS'::"AnnouncementAudience"
END;

CREATE TABLE "ProgramSession" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "campusId" TEXT,
    "title" TEXT,
    "startsAt" TIMESTAMP(3) NOT NULL,
    "endsAt" TIMESTAMP(3),
    "venue" TEXT,
    "status" "ProgramSessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "attendanceEnabled" BOOLEAN NOT NULL DEFAULT true,
    "instructions" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ProgramSession_pkey" PRIMARY KEY ("id")
);

INSERT INTO "ProgramSession" (
  "id", "programId", "campusId", "title", "startsAt", "endsAt", "venue", "status", "attendanceEnabled", "createdAt", "updatedAt"
)
SELECT
  md5(random()::text || clock_timestamp()::text || program."id"),
  program."id",
  program."campusId",
  'Main session',
  program."startsAt",
  program."endsAt",
  program."venue",
  'SCHEDULED',
  program."attendanceEnabled",
  NOW(),
  NOW()
FROM "Program" program;

UPDATE "AttendanceSession" session
SET "programSessionId" = ps."id", "campusId" = ps."campusId"
FROM "ProgramSession" ps
WHERE ps."programId" = session."programId"
  AND session."programSessionId" IS NULL;

CREATE INDEX "ProgramSession_programId_startsAt_idx" ON "ProgramSession"("programId", "startsAt");
CREATE INDEX "ProgramSession_campusId_startsAt_idx" ON "ProgramSession"("campusId", "startsAt");
CREATE INDEX "AttendanceSession_programSessionId_idx" ON "AttendanceSession"("programSessionId");
CREATE INDEX "AttendanceSession_campusId_idx" ON "AttendanceSession"("campusId");

ALTER TABLE "ProgramSession" ADD CONSTRAINT "ProgramSession_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ProgramSession" ADD CONSTRAINT "ProgramSession_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AttendanceSession" ADD CONSTRAINT "AttendanceSession_programSessionId_fkey" FOREIGN KEY ("programSessionId") REFERENCES "ProgramSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "AttendanceSession" ADD CONSTRAINT "AttendanceSession_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- One active attendance session per programme session. Legacy rows without a
-- programme session keep the old per-programme rule.
DROP INDEX IF EXISTS "AttendanceSession_one_open_per_program";
CREATE UNIQUE INDEX "AttendanceSession_one_open_per_program_session"
  ON "AttendanceSession"("programSessionId")
  WHERE "status" = 'OPEN' AND "programSessionId" IS NOT NULL;
CREATE UNIQUE INDEX "AttendanceSession_one_open_per_legacy_program"
  ON "AttendanceSession"("programId")
  WHERE "status" = 'OPEN' AND "programSessionId" IS NULL;
