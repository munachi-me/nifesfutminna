-- Birthday flyers and public publication. Birth year is still not stored.
ALTER TABLE "User"
  ADD COLUMN "birthdayPublic" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "birthdayPublicUpdatedAt" TIMESTAMP(3);

CREATE INDEX "User_birthdayPublic_status_idx" ON "User"("birthdayPublic", "status");

CREATE TYPE "BirthdayFlyerStatus" AS ENUM ('PENDING', 'GENERATING', 'READY', 'FAILED', 'SKIPPED');

CREATE TABLE "BirthdayTemplate" (
  "id" TEXT NOT NULL,
  "version" INTEGER NOT NULL,
  "name" TEXT NOT NULL DEFAULT 'Official NIFES birthday',
  "settings" JSONB NOT NULL,
  "isActive" BOOLEAN NOT NULL DEFAULT false,
  "createdById" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "activatedAt" TIMESTAMP(3),
  CONSTRAINT "BirthdayTemplate_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BirthdayTemplate_version_key" ON "BirthdayTemplate"("version");
CREATE INDEX "BirthdayTemplate_isActive_idx" ON "BirthdayTemplate"("isActive");

CREATE TABLE "BirthdayOccurrence" (
  "id" TEXT NOT NULL,
  "userId" TEXT NOT NULL,
  "occurrenceYear" INTEGER NOT NULL,
  "occurrenceMonth" INTEGER NOT NULL,
  "occurrenceDay" INTEGER NOT NULL,
  "flyerStatus" "BirthdayFlyerStatus" NOT NULL DEFAULT 'PENDING',
  "flyerError" TEXT,
  "flyerFileId" TEXT,
  "flyerTemplateVersion" INTEGER,
  "flyerProfileHash" TEXT,
  "generatedAt" TIMESTAMP(3),
  "publishedAt" TIMESTAMP(3),
  "excludedAt" TIMESTAMP(3),
  "excludedReason" TEXT,
  "popupShownAt" TIMESTAMP(3),
  "popupDismissedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "BirthdayOccurrence_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "BirthdayOccurrence_userId_occurrenceYear_key" ON "BirthdayOccurrence"("userId", "occurrenceYear");
CREATE UNIQUE INDEX "BirthdayOccurrence_flyerFileId_key" ON "BirthdayOccurrence"("flyerFileId");
CREATE INDEX "BirthdayOccurrence_occurrenceYear_occurrenceMonth_occurrenceDay_idx" ON "BirthdayOccurrence"("occurrenceYear", "occurrenceMonth", "occurrenceDay");
CREATE INDEX "BirthdayOccurrence_publishedAt_idx" ON "BirthdayOccurrence"("publishedAt");
CREATE INDEX "BirthdayOccurrence_flyerStatus_idx" ON "BirthdayOccurrence"("flyerStatus");

ALTER TABLE "BirthdayOccurrence"
  ADD CONSTRAINT "BirthdayOccurrence_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "BirthdayOccurrence"
  ADD CONSTRAINT "BirthdayOccurrence_flyerFileId_fkey"
  FOREIGN KEY ("flyerFileId") REFERENCES "StoredFile"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Flyer management is an administrative capability, separate from profile tags.
INSERT INTO "Permission" ("id", "key", "description")
VALUES ('perm_birthdays_manage', 'birthdays:manage', 'Manage birthday flyers, publication visibility and template versions')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE p."key" = 'birthdays:manage'
  AND r."key" IN ('SUPER_ADMIN', 'CAMPUS_PRESIDENT', 'CAMPUS_VICE_PRESIDENT', 'CAMPUS_GENERAL_SECRETARY', 'CAMPUS_AGS')
ON CONFLICT DO NOTHING;

-- One official template seed. Settings are editable by administrators.
INSERT INTO "BirthdayTemplate" ("id", "version", "name", "settings", "isActive", "activatedAt")
VALUES (
  'birthday_template_v1',
  1,
  'Official NIFES birthday',
  '{"eyebrow":"NIFES FUTMINNA CELEBRATES","greeting":"HAPPY BIRTHDAY","message":"May this new year be filled with grace, strength and joy.","footer":"One fellowship · two campuses","accent":"#e91e8c"}'::jsonb,
  true,
  CURRENT_TIMESTAMP
)
ON CONFLICT ("version") DO NOTHING;
