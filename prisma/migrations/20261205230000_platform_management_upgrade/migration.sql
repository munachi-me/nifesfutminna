-- CreateEnum
CREATE TYPE "AssetDeletionStatus" AS ENUM ('PENDING', 'RUNNING', 'SUCCEEDED', 'FAILED', 'SKIPPED');

-- AlterTable
ALTER TABLE "AccountDeletionRequest" ADD COLUMN     "cleanupCompletedAt" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "Announcement" ADD COLUMN     "programId" TEXT;

-- AlterTable
ALTER TABLE "EmailDeliveryRecord" ADD COLUMN     "acceptedAt" TIMESTAMP(3),
ADD COLUMN     "category" TEXT,
ADD COLUMN     "dedupeKey" TEXT,
ADD COLUMN     "entityId" TEXT,
ADD COLUMN     "entityType" TEXT,
ADD COLUMN     "htmlBody" TEXT,
ADD COLUMN     "lastAttemptAt" TIMESTAMP(3),
ADD COLUMN     "maxAttempts" INTEGER NOT NULL DEFAULT 5,
ADD COLUMN     "nextRetryAt" TIMESTAMP(3),
ADD COLUMN     "queuedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "relatedUserId" TEXT,
ADD COLUMN     "subject" TEXT,
ADD COLUMN     "textBody" TEXT,
ALTER COLUMN "attempts" SET DEFAULT 0,
ALTER COLUMN "status" SET DEFAULT 'QUEUED';

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "anonymizedAt" TIMESTAMP(3);

-- CreateTable
CREATE TABLE "AssetDeletionJob" (
    "id" TEXT NOT NULL,
    "storedFileId" TEXT,
    "storageKey" TEXT NOT NULL,
    "resourceType" TEXT NOT NULL DEFAULT 'image',
    "visibility" "StoredFileVisibility" NOT NULL DEFAULT 'PRIVATE',
    "originalName" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "ownerId" TEXT,
    "requestId" TEXT,
    "reason" TEXT NOT NULL,
    "status" "AssetDeletionStatus" NOT NULL DEFAULT 'PENDING',
    "attempts" INTEGER NOT NULL DEFAULT 0,
    "lastError" TEXT,
    "requestedById" TEXT,
    "requestedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastAttemptAt" TIMESTAMP(3),
    "nextRetryAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),

    CONSTRAINT "AssetDeletionJob_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "AssetDeletionJob_storedFileId_key" ON "AssetDeletionJob"("storedFileId");

-- CreateIndex
CREATE INDEX "AssetDeletionJob_status_nextRetryAt_idx" ON "AssetDeletionJob"("status", "nextRetryAt");

-- CreateIndex
CREATE INDEX "AssetDeletionJob_ownerId_idx" ON "AssetDeletionJob"("ownerId");

-- CreateIndex
CREATE INDEX "AssetDeletionJob_requestId_idx" ON "AssetDeletionJob"("requestId");

-- CreateIndex
CREATE UNIQUE INDEX "Announcement_programId_key" ON "Announcement"("programId");

-- CreateIndex
CREATE INDEX "Announcement_programId_idx" ON "Announcement"("programId");

-- CreateIndex
CREATE UNIQUE INDEX "EmailDeliveryRecord_dedupeKey_key" ON "EmailDeliveryRecord"("dedupeKey");

-- CreateIndex
CREATE INDEX "EmailDeliveryRecord_toEmail_idx" ON "EmailDeliveryRecord"("toEmail");

-- CreateIndex
CREATE INDEX "EmailDeliveryRecord_template_idx" ON "EmailDeliveryRecord"("template");

-- AddForeignKey
ALTER TABLE "AssetDeletionJob" ADD CONSTRAINT "AssetDeletionJob_storedFileId_fkey" FOREIGN KEY ("storedFileId") REFERENCES "StoredFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AssetDeletionJob" ADD CONSTRAINT "AssetDeletionJob_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "AccountDeletionRequest"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Announcement" ADD CONSTRAINT "Announcement_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE SET NULL ON UPDATE CASCADE;

