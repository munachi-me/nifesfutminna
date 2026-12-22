# Executive position hierarchy

NIFES FUTMinna uses one member identity and one family-head identity for every
executive designation. A person is never duplicated to hold a second position.

## Categories

| Category | Examples | Administrative access |
|---|---|---|
| `MAIN_HOUSE` | President, Vice-President, General Secretary, AGS, Financial Secretary, Treasurer, Brothers Cord, Sisters and Welfare Cord | Only the four general campus offices (President, Vice-President, General Secretary, AGS) receive general campus administration. Other Main House tags are identification unless a separate permission is granted. |
| `UNIT_HEAD` | Prayer Cord, Bible Study Cord, Ushering Cord, Technical Cord, Music Director, Press Cord, Evangelism Cord, Drama Cord, Academic Cord | Scoped to the Unit Head's own unit. Unit Heads are also members of the campus Main House Executive Council. |
| `UNIT_EXCO` | Other unit executives and announcement-only unit executives | No administrative access by virtue of the position. Announcement-only access is a separate role and remains limited to announcements. |
| `FORUM_HEAD` | Family LC / Forum Head | Scoped to the Forum Head's own family. |
| `FORUM_EXCO` | Other family executives and announcement-only family executives | No administrative access by virtue of the position. Announcement-only access is separate and limited to announcements. |
| `ASSISTANT_BROTHERS_CORD` | Assistant Brothers Cord | Designation only. It does not grant the full Brothers Cord permissions. |
| `ASSISTANT_SISTERS_CORD` | Assistant Sisters Cord | Designation only. It does not grant the full Sisters and Welfare Cord permissions. |

`FYB_CORD` is not a separate category or appointment. The current 500L Forum
Head receives the FYB Cord tag on the same `FamilyHeadTerm`; see
[`ROLES_AND_PERMISSIONS.md`](ROLES_AND_PERMISSIONS.md#fyb-cord-dual-designation).

## Combination policy

The server policy and the PostgreSQL trigger enforce the same rules.

| Existing position | Proposed position | Result |
|---|---|---|
| Main House (campus office) | Another Main House | Rejected: `MAIN_HOUSE_LIMIT` |
| Main House (campus office) | Unit Head or Unit Exco | Rejected: `MAIN_HOUSE_UNIT_CONFLICT` |
| Unit Head or Unit Exco | Main House (campus office) | Rejected: `MAIN_HOUSE_UNIT_CONFLICT` |
| Unit Head or Unit Exco | Another Unit position | Rejected: `UNIT_LIMIT` |
| Forum Head | Another Forum Head | Rejected: `FORUM_HEAD_LIMIT` |
| Forum Head or Forum Exco | Main House, Unit or another Forum position | Allowed; each position keeps only its own permissions |
| Assistant Cord | Any other position | Allowed; the Assistant Cord remains a designation only |
| Any position | Same exclusive position held by someone else | Rejected: `POSITION_OCCUPIED` |

A member may hold multiple Assistant Cord designations only when the categories
are different; the same campus Assistant Cord position has one active holder.

## Assignment ledger

`ExecutiveAssignment` is the canonical active/history ledger:

- `category`, `title`, `positionKey`
- `campusId`, optional `unitId`, optional `familyId`
- classification booleans (`countsAsMainHouse`, `isUnitHead`, `isUnitExco`,
  `isForumHead`, `isForumExco`, `isAssistantCord`)
- `genderEligibility`
- `status` (`ACTIVE` or `ENDED`) and timestamps
- `assignedById`, `reason`
- `sourceType` / `sourceId` linking back to the operational record

The existing operational tables remain the source of truth for membership and
leadership records. The ledger is written in the same transaction as those
records. If a legacy record has no ledger row, position resolution falls back to
the operational record so existing data is not hidden.

## Server enforcement

- `src/modules/positions/position.policy.ts` validates combinations and scope.
- `src/modules/positions/position-assignments.service.ts` writes the ledger and
  ends history.
- Leadership, membership and announcement-executive services call the same
  policy; there is no alternate write path that bypasses it.
- Migration `20261219130000_executive_position_assignment` backfills existing
  records.
- Migration `20261219140000_executive_assignment_concurrency_guard` adds
  per-member and per-position advisory locks, gender checks, Forum Head limits
  and Assistant Cord exclusivity to the database trigger.
- `npm run audit:positions` is a read-only conflict audit. It never deletes
  existing conflicts; administrators must end the older appointment explicitly.

## Assistant Cord permissions

Assistant Cord tags are display and recognition tags. They do not add a
`RoleAssignment` and do not pass `can(actor, "leadership:manage", ...)` or any
Cord data-access check. The full Brothers Cord and Sisters and Welfare Cord
permissions remain with those respective offices and their gender-scoped
records.
