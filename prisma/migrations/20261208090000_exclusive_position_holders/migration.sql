-- One active holder per position. Historical rows are retained by ending them,
-- never by deleting assignment, role, or tag history.

-- Campus Main House positions: keep the earliest active holder and end any
-- duplicate active assignments created before this constraint existed.
WITH ranked AS (
  SELECT
    id,
    "userId",
    "positionId",
    ROW_NUMBER() OVER (
      PARTITION BY "positionId"
      ORDER BY "effectiveFrom" ASC, "createdAt" ASC, id ASC
    ) AS row_number
  FROM "LeadershipAssignment"
  WHERE "effectiveUntil" IS NULL
),
demoted AS (
  UPDATE "LeadershipAssignment" AS assignment
  SET "effectiveUntil" = NOW()
  FROM ranked
  WHERE assignment.id = ranked.id AND ranked.row_number > 1
  RETURNING assignment.id, assignment."userId", assignment."positionId"
),
ended_roles AS (
  UPDATE "RoleAssignment" AS role_assignment
  SET "effectiveUntil" = NOW()
  FROM demoted
  JOIN "CampusLeadershipPosition" AS position ON position.id = demoted."positionId"
  JOIN "Role" AS role ON role.key = CASE position.key
    WHEN 'PRESIDENT' THEN 'CAMPUS_PRESIDENT'
    WHEN 'VICE_PRESIDENT' THEN 'CAMPUS_VICE_PRESIDENT'
    WHEN 'GENERAL_SECRETARY' THEN 'CAMPUS_GENERAL_SECRETARY'
    WHEN 'AGS' THEN 'CAMPUS_AGS'
    WHEN 'FINANCIAL_SECRETARY' THEN 'CAMPUS_FINANCIAL_SECRETARY'
    WHEN 'TREASURER' THEN 'CAMPUS_TREASURER'
    WHEN 'SISTERS_WELFARE_CORD' THEN 'CAMPUS_SISTERS_WELFARE_CORD'
    WHEN 'BROTHERS_CORD' THEN 'CAMPUS_BROTHERS_CORD'
  END
  WHERE role_assignment."userId" = demoted."userId"
    AND role_assignment."roleId" = role.id
    AND role_assignment."campusId" = position."campusId"
    AND role_assignment."effectiveUntil" IS NULL
  RETURNING role_assignment.id
),
ended_tags AS (
  UPDATE "UserTag" AS user_tag
  SET "effectiveUntil" = NOW()
  FROM demoted
  JOIN "CampusLeadershipPosition" AS position ON position.id = demoted."positionId"
  JOIN "Tag" AS tag ON tag.key = CASE position.key
    WHEN 'PRESIDENT' THEN 'PRESIDENT'
    WHEN 'VICE_PRESIDENT' THEN 'VICE_PRESIDENT'
    WHEN 'GENERAL_SECRETARY' THEN 'GENERAL_SECRETARY'
    WHEN 'AGS' THEN 'ASSISTANT_GENERAL_SECRETARY'
    WHEN 'FINANCIAL_SECRETARY' THEN 'FINANCIAL_SECRETARY'
    WHEN 'TREASURER' THEN 'TREASURER'
    WHEN 'SISTERS_WELFARE_CORD' THEN 'SISTERS_CORD'
    WHEN 'BROTHERS_CORD' THEN 'BROTHERS_CORD'
  END
  WHERE user_tag."userId" = demoted."userId"
    AND user_tag."tagId" = tag.id
    AND user_tag."campusId" = position."campusId"
    AND user_tag."effectiveUntil" IS NULL
  RETURNING user_tag.id
)
SELECT 1;

-- Unit Head: keep the earliest active head and demote duplicate active heads.
WITH ranked AS (
  SELECT
    id,
    "userId",
    "unitId",
    ROW_NUMBER() OVER (
      PARTITION BY "unitId"
      ORDER BY "joinedAt" ASC, id ASC
    ) AS row_number
  FROM "UnitMembership"
  WHERE role = 'HEAD'::"UnitMemberRole" AND status = 'ACTIVE'::"MembershipStatus"
),
demoted AS (
  UPDATE "UnitMembership" AS membership
  SET role = 'MEMBER'::"UnitMemberRole"
  FROM ranked
  WHERE membership.id = ranked.id AND ranked.row_number > 1
  RETURNING membership.id, membership."userId", membership."unitId"
),
ended_roles AS (
  UPDATE "RoleAssignment" AS role_assignment
  SET "effectiveUntil" = NOW()
  FROM demoted
  JOIN "Role" AS role ON role.key = 'UNIT_HEAD'
  WHERE role_assignment."userId" = demoted."userId"
    AND role_assignment."roleId" = role.id
    AND role_assignment."unitId" = demoted."unitId"
    AND role_assignment."effectiveUntil" IS NULL
  RETURNING role_assignment.id
),
ended_tags AS (
  UPDATE "UserTag" AS user_tag
  SET "effectiveUntil" = NOW()
  FROM demoted
  JOIN "Tag" AS tag ON tag.key = 'UNIT_HEAD'
  WHERE user_tag."userId" = demoted."userId"
    AND user_tag."tagId" = tag.id
    AND user_tag."unitId" = demoted."unitId"
    AND user_tag."effectiveUntil" IS NULL
  RETURNING user_tag.id
)
SELECT 1;

-- Forum Head: keep the earliest active term and end duplicate active terms.
WITH ranked AS (
  SELECT
    id,
    "userId",
    "familyId",
    ROW_NUMBER() OVER (
      PARTITION BY "familyId"
      ORDER BY "startedAt" ASC, id ASC
    ) AS row_number
  FROM "FamilyHeadTerm"
  WHERE "endedAt" IS NULL
),
demoted AS (
  UPDATE "FamilyHeadTerm" AS term
  SET "endedAt" = NOW()
  FROM ranked
  WHERE term.id = ranked.id AND ranked.row_number > 1
  RETURNING term.id, term."userId", term."familyId"
),
demoted_memberships AS (
  UPDATE "FamilyMembership" AS membership
  SET role = 'MEMBER'::"FamilyMemberRole"
  FROM demoted
  WHERE membership."userId" = demoted."userId"
    AND membership."familyId" = demoted."familyId"
    AND membership.role = 'HEAD'::"FamilyMemberRole"
  RETURNING membership.id
),
ended_roles AS (
  UPDATE "RoleAssignment" AS role_assignment
  SET "effectiveUntil" = NOW()
  FROM demoted
  JOIN "Role" AS role ON role.key = 'FAMILY_HEAD'
  WHERE role_assignment."userId" = demoted."userId"
    AND role_assignment."roleId" = role.id
    AND role_assignment."familyId" = demoted."familyId"
    AND role_assignment."effectiveUntil" IS NULL
  RETURNING role_assignment.id
),
ended_tags AS (
  UPDATE "UserTag" AS user_tag
  SET "effectiveUntil" = NOW()
  FROM demoted
  JOIN "Tag" AS tag ON tag.key IN ('FAMILY_HEAD', 'FYB_CORD')
  WHERE user_tag."userId" = demoted."userId"
    AND user_tag."tagId" = tag.id
    AND user_tag."familyId" = demoted."familyId"
    AND user_tag."effectiveUntil" IS NULL
  RETURNING user_tag.id
)
SELECT 1;

CREATE UNIQUE INDEX "LeadershipAssignment_active_position_key"
  ON "LeadershipAssignment" ("positionId")
  WHERE "effectiveUntil" IS NULL;

CREATE UNIQUE INDEX "FamilyHeadTerm_active_family_key"
  ON "FamilyHeadTerm" ("familyId")
  WHERE "endedAt" IS NULL;

CREATE UNIQUE INDEX "UnitMembership_active_head_key"
  ON "UnitMembership" ("unitId")
  WHERE role = 'HEAD'::"UnitMemberRole" AND status = 'ACTIVE'::"MembershipStatus";
