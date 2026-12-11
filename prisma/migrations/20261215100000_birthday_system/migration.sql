-- Birthday data is day/month only. No birth year is collected or stored.
ALTER TABLE "User"
  ADD COLUMN "birthdayDay" INTEGER,
  ADD COLUMN "birthdayMonth" INTEGER,
  ADD COLUMN "birthdayVisible" BOOLEAN NOT NULL DEFAULT true;

ALTER TABLE "User"
  ADD CONSTRAINT "User_birthday_pair_check" CHECK (
    ("birthdayDay" IS NULL AND "birthdayMonth" IS NULL)
    OR (
      "birthdayDay" IS NOT NULL
      AND "birthdayMonth" IS NOT NULL
      AND "birthdayMonth" BETWEEN 1 AND 12
      AND "birthdayDay" BETWEEN 1 AND 31
      AND NOT ("birthdayMonth" IN (4, 6, 9, 11) AND "birthdayDay" > 30)
      AND NOT ("birthdayMonth" = 2 AND "birthdayDay" > 29)
    )
  );

CREATE INDEX "User_birthdayMonth_birthdayDay_idx" ON "User"("birthdayMonth", "birthdayDay");

ALTER TABLE "Notification" ADD COLUMN "dedupeKey" TEXT;
CREATE UNIQUE INDEX "Notification_dedupeKey_key" ON "Notification"("dedupeKey");

ALTER TABLE "NotificationPreference" ADD COLUMN "birthdayUpdates" BOOLEAN NOT NULL DEFAULT true;
