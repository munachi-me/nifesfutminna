-- CreateEnum
CREATE TYPE "MembershipExitType" AS ENUM ('UNIT', 'FAMILY', 'DCG');

-- CreateEnum
CREATE TYPE "MembershipExitStatus" AS ENUM ('PENDING', 'APPROVED', 'DECLINED', 'WITHDRAWN');

-- AlterTable
ALTER TABLE "DcgGroup" ALTER COLUMN "updatedAt" DROP DEFAULT;

-- CreateTable
CREATE TABLE "MembershipExitRequest" (
    "id" TEXT NOT NULL,
    "membershipType" "MembershipExitType" NOT NULL,
    "membershipId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "campusId" TEXT NOT NULL,
    "unitId" TEXT,
    "familyId" TEXT,
    "dcgGroupId" TEXT,
    "status" "MembershipExitStatus" NOT NULL DEFAULT 'PENDING',
    "reason" TEXT,
    "decisionReason" TEXT,
    "decidedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MembershipExitRequest_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "MembershipExitRequest_status_membershipType_campusId_idx" ON "MembershipExitRequest"("status", "membershipType", "campusId");

-- CreateIndex
CREATE INDEX "MembershipExitRequest_userId_status_idx" ON "MembershipExitRequest"("userId", "status");

-- CreateIndex
CREATE INDEX "MembershipExitRequest_membershipType_membershipId_status_idx" ON "MembershipExitRequest"("membershipType", "membershipId", "status");

-- CreateIndex
CREATE INDEX "MembershipExitRequest_unitId_status_idx" ON "MembershipExitRequest"("unitId", "status");

-- CreateIndex
CREATE INDEX "MembershipExitRequest_familyId_status_idx" ON "MembershipExitRequest"("familyId", "status");

-- CreateIndex
CREATE INDEX "MembershipExitRequest_dcgGroupId_status_idx" ON "MembershipExitRequest"("dcgGroupId", "status");

-- A membership can have at most one pending exit request. Partial indexes are
-- not representable in the Prisma schema, so this guard lives in the migration.
CREATE UNIQUE INDEX "MembershipExitRequest_pending_membership_key"
  ON "MembershipExitRequest"("membershipType", "membershipId")
  WHERE "status" = 'PENDING';

-- AddForeignKey
ALTER TABLE "MembershipExitRequest" ADD CONSTRAINT "MembershipExitRequest_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipExitRequest" ADD CONSTRAINT "MembershipExitRequest_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipExitRequest" ADD CONSTRAINT "MembershipExitRequest_campusId_fkey" FOREIGN KEY ("campusId") REFERENCES "Campus"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipExitRequest" ADD CONSTRAINT "MembershipExitRequest_unitId_fkey" FOREIGN KEY ("unitId") REFERENCES "Unit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipExitRequest" ADD CONSTRAINT "MembershipExitRequest_familyId_fkey" FOREIGN KEY ("familyId") REFERENCES "CampusFamily"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MembershipExitRequest" ADD CONSTRAINT "MembershipExitRequest_dcgGroupId_fkey" FOREIGN KEY ("dcgGroupId") REFERENCES "DcgGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;
