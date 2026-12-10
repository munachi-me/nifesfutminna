-- Public prayer requests are private by default and routed to a campus
-- Prayer Unit. No requester account or submitter relation is required.

CREATE TYPE "PrayerRequestCategory" AS ENUM ('PERSONAL', 'FAMILY', 'ACADEMIC', 'SPIRITUAL_GROWTH', 'HEALTH', 'THANKSGIVING', 'OTHER');
CREATE TYPE "PrayerRequestStatus" AS ENUM ('NEW', 'RECEIVED', 'IN_PRAYER', 'ANSWERED', 'ARCHIVED');

CREATE TABLE "PrayerRequest" (
    "id" TEXT NOT NULL,
    "name" TEXT,
    "email" TEXT,
    "phone" TEXT,
    "body" TEXT NOT NULL,
    "category" "PrayerRequestCategory" NOT NULL DEFAULT 'OTHER',
    "contactConsent" BOOLEAN NOT NULL DEFAULT false,
    "status" "PrayerRequestStatus" NOT NULL DEFAULT 'NEW',
    "campusId" TEXT,
    "assignedUnitId" TEXT,
    "assignedToId" TEXT,
    "submissionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "archivedAt" TIMESTAMP(3),

    CONSTRAINT "PrayerRequest_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "PrayerRequestNote" (
    "id" TEXT NOT NULL,
    "requestId" TEXT NOT NULL,
    "authorId" TEXT,
    "body" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrayerRequestNote_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PrayerRequest_submissionId_key" ON "PrayerRequest"("submissionId");
CREATE INDEX "PrayerRequest_status_createdAt_idx" ON "PrayerRequest"("status", "createdAt");
CREATE INDEX "PrayerRequest_campusId_status_idx" ON "PrayerRequest"("campusId", "status");
CREATE INDEX "PrayerRequest_assignedToId_idx" ON "PrayerRequest"("assignedToId");
CREATE INDEX "PrayerRequestNote_requestId_createdAt_idx" ON "PrayerRequestNote"("requestId", "createdAt");

ALTER TABLE "PrayerRequest" ADD CONSTRAINT "PrayerRequest_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PrayerRequest" ADD CONSTRAINT "PrayerRequest_assignedUnitId_fkey" FOREIGN KEY ("assignedUnitId") REFERENCES "Unit"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PrayerRequest" ADD CONSTRAINT "PrayerRequest_assignedToId_fkey" FOREIGN KEY ("assignedToId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "PrayerRequestNote" ADD CONSTRAINT "PrayerRequestNote_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrayerRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "PrayerRequestNote" ADD CONSTRAINT "PrayerRequestNote_authorId_fkey" FOREIGN KEY ("authorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
