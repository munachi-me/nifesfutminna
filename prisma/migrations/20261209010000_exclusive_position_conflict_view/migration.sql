-- Read-only preflight surface for reviewing duplicate active holders before
-- applying or relying on the exclusive-position constraints. This view never
-- mutates assignments, roles, tags or history.
CREATE OR REPLACE VIEW "ExclusivePositionConflict" AS
SELECT
  'CAMPUS'::text AS "kind",
  assignment."positionId" AS "positionId",
  position."campusId" AS "campusId",
  NULL::text AS "unitId",
  NULL::text AS "familyId",
  COUNT(*)::int AS "activeHolders",
  string_agg(assignment."userId", ',' ORDER BY assignment."userId") AS "userIds"
FROM "LeadershipAssignment" AS assignment
JOIN "CampusLeadershipPosition" AS position ON position."id" = assignment."positionId"
WHERE assignment."effectiveUntil" IS NULL
GROUP BY assignment."positionId", position."campusId"
HAVING COUNT(*) > 1

UNION ALL

SELECT
  'UNIT'::text AS "kind",
  membership."unitId" AS "positionId",
  unit."campusId" AS "campusId",
  membership."unitId" AS "unitId",
  NULL::text AS "familyId",
  COUNT(*)::int AS "activeHolders",
  string_agg(membership."userId", ',' ORDER BY membership."userId") AS "userIds"
FROM "UnitMembership" AS membership
JOIN "Unit" AS unit ON unit."id" = membership."unitId"
WHERE membership."role" = 'HEAD'::"UnitMemberRole"
  AND membership."status" = 'ACTIVE'::"MembershipStatus"
GROUP BY membership."unitId", unit."campusId"
HAVING COUNT(*) > 1

UNION ALL

SELECT
  'FAMILY'::text AS "kind",
  term."familyId" AS "positionId",
  family."campusId" AS "campusId",
  NULL::text AS "unitId",
  term."familyId" AS "familyId",
  COUNT(*)::int AS "activeHolders",
  string_agg(term."userId", ',' ORDER BY term."userId") AS "userIds"
FROM "FamilyHeadTerm" AS term
JOIN "CampusFamily" AS family ON family."id" = term."familyId"
WHERE term."endedAt" IS NULL
GROUP BY term."familyId", family."campusId"
HAVING COUNT(*) > 1;
