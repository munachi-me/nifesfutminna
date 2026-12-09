-- A member may hold only one ACTIVE DCG cell membership. Keep the most recent
-- active record for each member, end older duplicates, then enforce the rule.
WITH ranked AS (
  SELECT
    id,
    ROW_NUMBER() OVER (PARTITION BY "userId" ORDER BY "joinedAt" DESC, id DESC) AS row_number
  FROM "DcgMembership"
  WHERE status = 'ACTIVE'
)
UPDATE "DcgMembership" AS membership
SET
  status = 'REMOVED',
  "decidedAt" = NOW(),
  note = CONCAT_WS(' ', NULLIF(membership.note, ''), 'Superseded by the one-active-DCG-cell rule')
FROM ranked
WHERE membership.id = ranked.id
  AND ranked.row_number > 1;

CREATE UNIQUE INDEX "DcgMembership_one_active_per_user"
  ON "DcgMembership" ("userId")
  WHERE status = 'ACTIVE';

-- Wider campus administrators (President, Vice-President, General Secretary
-- and AGS) can assign, replace and remove DCG facilitators within their campus.
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role.id, permission.id
FROM "Role" AS role
CROSS JOIN "Permission" AS permission
WHERE role.key IN (
  'CAMPUS_PRESIDENT',
  'CAMPUS_VICE_PRESIDENT',
  'CAMPUS_GENERAL_SECRETARY',
  'CAMPUS_AGS'
)
  AND permission.key = 'dcg:facilitator.manage'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
