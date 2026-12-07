-- Cap sessions issued under the previous 30-day policy at seven days from
-- their last update. New sessions are issued with a seven-day lifetime by
-- Better Auth. This is intentionally an update, not a schema change.
UPDATE "Session"
SET "expiresAt" = "updatedAt" + INTERVAL '7 days'
WHERE "expiresAt" > "updatedAt" + INTERVAL '7 days';
