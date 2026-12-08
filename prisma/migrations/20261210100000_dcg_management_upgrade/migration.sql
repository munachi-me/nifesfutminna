-- DCG cell management: cell classification, location details, facilitator
-- history, membership workflow and scoped resources. Existing rows are
-- preserved; new columns receive safe defaults.

CREATE TYPE "DcgCellType" AS ENUM ('ON_CAMPUS', 'OFF_CAMPUS');
CREATE TYPE "DcgGenderComposition" AS ENUM ('MALE_ONLY', 'FEMALE_ONLY', 'MIXED');
CREATE TYPE "DcgMembershipStatus" AS ENUM ('PENDING', 'ACTIVE', 'REJECTED', 'REMOVED');

ALTER TABLE "DcgGroup"
  ADD COLUMN "description" TEXT,
  ADD COLUMN "cellType" "DcgCellType" NOT NULL DEFAULT 'ON_CAMPUS',
  ADD COLUMN "genderComposition" "DcgGenderComposition" NOT NULL DEFAULT 'MIXED',
  ADD COLUMN "locationName" TEXT,
  ADD COLUMN "locationAddress" TEXT,
  ADD COLUMN "locationDescription" TEXT,
  ADD COLUMN "mapUrl" TEXT,
  ADD COLUMN "meetingSchedule" TEXT,
  ADD COLUMN "archivedAt" TIMESTAMP(3),
  ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

ALTER TABLE "DcgMembership"
  ADD COLUMN "status" "DcgMembershipStatus" NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  ADD COLUMN "decidedAt" TIMESTAMP(3),
  ADD COLUMN "decidedById" TEXT,
  ADD COLUMN "reviewRequired" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "note" TEXT;

CREATE TABLE "DcgFacilitatorAssignment" (
  "id" TEXT NOT NULL,
  "dcgGroupId" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "startedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "endedAt" TIMESTAMP(3),
  "assignedById" TEXT,
  "notes" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "DcgFacilitatorAssignment_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "StoredFile"
  ADD COLUMN "scopeDcgGroupId" TEXT,
  ADD COLUMN "dcgCategory" TEXT,
  ADD COLUMN "description" TEXT;

ALTER TYPE "AnnouncementAudience" ADD VALUE IF NOT EXISTS 'DCG_ALL';

CREATE INDEX "DcgGroup_campusId_isActive_idx" ON "DcgGroup"("campusId", "isActive");
CREATE INDEX "DcgGroup_campusId_genderComposition_idx" ON "DcgGroup"("campusId", "genderComposition");
CREATE INDEX "DcgMembership_dcgGroupId_status_idx" ON "DcgMembership"("dcgGroupId", "status");
CREATE INDEX "DcgMembership_userId_status_idx" ON "DcgMembership"("userId", "status");
CREATE INDEX "DcgFacilitatorAssignment_dcgGroupId_endedAt_idx" ON "DcgFacilitatorAssignment"("dcgGroupId", "endedAt");
CREATE INDEX "DcgFacilitatorAssignment_userId_idx" ON "DcgFacilitatorAssignment"("userId");
CREATE UNIQUE INDEX "DcgFacilitatorAssignment_active_group_key"
  ON "DcgFacilitatorAssignment"("dcgGroupId")
  WHERE "endedAt" IS NULL;
CREATE INDEX "StoredFile_scopeDcgGroupId_idx" ON "StoredFile"("scopeDcgGroupId");

ALTER TABLE "DcgMembership"
  ADD CONSTRAINT "DcgMembership_decidedById_fkey"
  FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "DcgFacilitatorAssignment"
  ADD CONSTRAINT "DcgFacilitatorAssignment_dcgGroupId_fkey"
  FOREIGN KEY ("dcgGroupId") REFERENCES "DcgGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DcgFacilitatorAssignment"
  ADD CONSTRAINT "DcgFacilitatorAssignment_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "DcgFacilitatorAssignment"
  ADD CONSTRAINT "DcgFacilitatorAssignment_assignedById_fkey"
  FOREIGN KEY ("assignedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "StoredFile"
  ADD CONSTRAINT "StoredFile_scopeDcgGroupId_fkey"
  FOREIGN KEY ("scopeDcgGroupId") REFERENCES "DcgGroup"("id") ON DELETE SET NULL ON UPDATE CASCADE;
