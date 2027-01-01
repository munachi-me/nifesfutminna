-- Multi-platform notification destinations. Native devices use Expo push
-- tokens; installed PWAs use a Web Push endpoint with VAPID subscription keys.
CREATE TYPE "PushDeviceKind" AS ENUM ('EXPO', 'WEB');

CREATE TYPE "PushDevicePlatform" AS ENUM ('ANDROID', 'IOS', 'WEB');

ALTER TABLE "NotificationPreference" ADD COLUMN "pushEnabled" BOOLEAN NOT NULL DEFAULT true;

CREATE TABLE "PushDevice" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "kind" "PushDeviceKind" NOT NULL,
    "platform" "PushDevicePlatform" NOT NULL,
    "token" TEXT NOT NULL,
    "endpoint" TEXT,
    "p256dh" TEXT,
    "auth" TEXT,
    "deviceName" TEXT,
    "appVersion" TEXT,
    "userAgent" TEXT,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "lastSeenAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastFailureAt" TIMESTAMP(3),
    "failureCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PushDevice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "PushDevice_token_key" ON "PushDevice"("token");
CREATE INDEX "PushDevice_userId_enabled_idx" ON "PushDevice"("userId", "enabled");
CREATE INDEX "PushDevice_kind_enabled_idx" ON "PushDevice"("kind", "enabled");
CREATE INDEX "PushDevice_platform_enabled_idx" ON "PushDevice"("platform", "enabled");

ALTER TABLE "PushDevice" ADD CONSTRAINT "PushDevice_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
