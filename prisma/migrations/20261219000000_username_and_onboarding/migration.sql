-- Username identity and progressive onboarding state.
ALTER TABLE "User" ADD COLUMN "username" TEXT;
ALTER TABLE "User" ADD COLUMN "usernameNormalized" TEXT;
ALTER TABLE "User" ADD COLUMN "onboardingCompletedAt" TIMESTAMP(3);

CREATE UNIQUE INDEX "User_usernameNormalized_key" ON "User"("usernameNormalized");

-- Keep the public username readable while enforcing one normalized identity.
ALTER TABLE "User" ADD CONSTRAINT "User_username_format_check"
  CHECK ("username" IS NULL OR "username" ~ '^[A-Za-z][A-Za-z0-9_]{2,29}$');
ALTER TABLE "User" ADD CONSTRAINT "User_username_normalized_check"
  CHECK ("username" IS NULL OR "usernameNormalized" = lower("username"));

-- Existing verified members with a complete profile stay out of onboarding.
UPDATE "User"
SET "onboardingCompletedAt" = NOW()
WHERE "emailVerified" = true
  AND "phone" IS NOT NULL
  AND "gender" IS NOT NULL
  AND "campusId" IS NOT NULL
  AND "department" IS NOT NULL
  AND "academicLevel" IS NOT NULL
  AND "location" IS NOT NULL
  AND "photoFileId" IS NOT NULL
  AND "birthdayDay" IS NOT NULL
  AND "birthdayMonth" IS NOT NULL;
