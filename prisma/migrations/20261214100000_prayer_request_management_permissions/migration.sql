-- Prayer request management is granted to the campus President, Vice-President
-- and General Secretary. AGS keeps general campus administration without this
-- permission. Unit Heads receive it at unit scope; only the Prayer Unit Head
-- can satisfy the Prayer Unit scope check.

INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id"
FROM "Role" r
CROSS JOIN "Permission" p
WHERE r."key" IN (
    'CAMPUS_PRESIDENT',
    'CAMPUS_VICE_PRESIDENT',
    'CAMPUS_GENERAL_SECRETARY',
    'UNIT_HEAD'
  )
  AND p."key" = 'prayer:manage'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
