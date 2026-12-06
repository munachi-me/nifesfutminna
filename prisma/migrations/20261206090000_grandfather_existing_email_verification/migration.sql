-- Email verification becomes mandatory for accounts created from this release.
-- Accounts that already existed before the change are grandfathered so current
-- members are not locked out of the portal on deployment.
UPDATE "User"
SET "emailVerified" = true,
    "updatedAt" = NOW()
WHERE "emailVerified" = false;
