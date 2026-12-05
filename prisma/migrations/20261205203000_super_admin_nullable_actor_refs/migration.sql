-- The environment Super Administrator has no User row, so required actor
-- foreign keys must be nullable for system-attributed records.
ALTER TABLE "Program" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "Announcement" ALTER COLUMN "createdById" DROP NOT NULL;
ALTER TABLE "AttendanceSession" ALTER COLUMN "openedById" DROP NOT NULL;
ALTER TABLE "AttendanceCorrection" ALTER COLUMN "actorId" DROP NOT NULL;
