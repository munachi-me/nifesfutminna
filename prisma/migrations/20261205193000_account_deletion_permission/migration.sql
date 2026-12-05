-- Add the account deletion review permission for existing deployments.
INSERT INTO "Permission" ("id", "key", "description")
VALUES ('perm_accounts_deletion_review', 'accounts:deletion.review', 'Review and decide account deletion requests')
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT role."id", permission."id"
FROM "Role" AS role
CROSS JOIN "Permission" AS permission
WHERE role."key" IN ('SUPER_ADMIN', 'CAMPUS_PRESIDENT', 'CAMPUS_VICE_PRESIDENT', 'CAMPUS_GENERAL_SECRETARY', 'CAMPUS_AGS')
  AND permission."key" = 'accounts:deletion.review'
ON CONFLICT DO NOTHING;
