# Roles and permissions

Designations and tags identify people. They never grant permissions. Permissions come from `RoleAssignment` rows and are checked by `src/lib/rbac/authorize.ts` on the server.

## Administrator authentication

Administrators do not receive separate accounts. A person registers through the normal member flow, signs in at `/admin/login` with that member email or username and password, then selects one active administrative position. The selected position is stored in a signed, HTTP-only admin-context cookie and revalidated against the live `RoleAssignment` on every admin request. Revoking or ending the assignment invalidates that admin context.

Only the campus President, campus Vice President and the environment Super Administrator may grant or revoke administrative positions. A person cannot grant or remove their own administrative position. Assignments add a tag and a scoped role assignment to the same member record.

The Super Administrator is an environment credential (`SAU`/`SAP`), not a `User` row and not a member account. It signs in at `/super-admin/login`, cannot be granted to a member, and is used for member, position, role, permission, security and audit maintenance. The `SUPER_ADMIN` role row remains reserved for that environment identity; granting it through member administration is rejected.

## Role templates

| Role | Scope | Administrative permissions |
|---|---|---|
| `SUPER_ADMIN` | SYSTEM | All permissions, including `system:manage`, `roles:manage`, `storage:manage` and audit access |
| `CAMPUS_PRESIDENT` | CAMPUS | General campus administration + `prayer:manage` |
| `CAMPUS_VICE_PRESIDENT` | CAMPUS | General campus administration + `prayer:manage` |
| `CAMPUS_GENERAL_SECRETARY` | CAMPUS | General campus administration + `prayer:manage` |
| `CAMPUS_AGS` | CAMPUS | General campus administration; no prayer-request access |
| `CAMPUS_FINANCIAL_SECRETARY` | CAMPUS | `members:read` only; no administration |
| `CAMPUS_TREASURER` | CAMPUS | `members:read` only; no administration |
| `CAMPUS_SISTERS_WELFARE_CORD` | CAMPUS, gender FEMALE | `members:read.sisters`, `members:manage.sisters` |
| `CAMPUS_BROTHERS_CORD` | CAMPUS, gender MALE | `members:read.brothers`, `members:manage.brothers` |
| `UNIT_HEAD` | UNIT | Unit management, unit membership decisions, unit programs/announcements/attendance, scoped member read, private files and unit-scoped `prayer:manage` (only the Prayer Unit Head passes the Prayer Unit scope check) |
| `FAMILY_HEAD` | FAMILY | Family management, family membership decisions, family programs/announcements/attendance, scoped member read and private files |
| `UNIT_ANNOUNCEMENTS_EXECUTIVE` | UNIT | `announcements:manage` only; appointed by the Unit Head |
| `FAMILY_ANNOUNCEMENTS_EXECUTIVE` | FAMILY | `announcements:manage` only; appointed by the Family LC |
| `MEMBER` | CAMPUS | No administrative permissions |

The four general campus administrators receive: `members:read`, `members:read.contact`, `members:manage`, `leadership:manage`, `tags:manage`, `units:manage`, `units:membership.decide`, `families:manage`, `families:membership.decide`, `families:head.assign`, `families:reassign`, `dcg:manage`, `programs:manage`, `programs:approve`, `announcements:manage`, `attendance:manage`, `attendance:mark`, `attendance:correct`, `services:manage`, `services:review`, `files:manage`, `files:read.private`, `audit:read` and `accounts:deletion.review`. The President, Vice President and General Secretary additionally receive `prayer:manage`; AGS does not.

## Executive position categories

Every executive appointment is classified in the `ExecutiveAssignment` ledger. Categories are `MAIN_HOUSE`, `UNIT_HEAD`, `UNIT_EXCO`, `FORUM_HEAD`, `FORUM_EXCO`, `ASSISTANT_BROTHERS_CORD` and `ASSISTANT_SISTERS_CORD`.

The server policy and the PostgreSQL trigger enforce the same combination rules:

- one active Main House campus office per member;
- a Main House campus office cannot be combined with a Unit Head or Unit Exco position;
- one active Unit position per member (Unit Head or Unit Exco);
- one active Forum Head per member;
- Forum positions may be combined with Main House or Unit positions;
- Assistant Cord positions are designations only and may be combined with other positions;
- each exclusive position has one active holder.

A second holder is rejected with `POSITION_OCCUPIED`. Combination failures return `MAIN_HOUSE_LIMIT`, `MAIN_HOUSE_UNIT_CONFLICT`, `UNIT_LIMIT` or `FORUM_HEAD_LIMIT`. The database trigger and the service policy use the same reasons. See [Executive position hierarchy](EXECUTIVE_POSITION_HIERARCHY.md) for the full matrix.

Assistant Brothers Cord and Assistant Sisters Cord receive `ASSISTANT_BROTHERS_CORD` or `ASSISTANT_SISTERS_CORD` tags. They receive no `RoleAssignment`, no `leadership:manage` permission and no full Brothers Cord or Sisters and Welfare Cord data access. Their tags are visible on the member profile and directory but do not grant administrative access.

## Prayer request access

- Campus President, Vice President and General Secretary receive `prayer:manage` at their campus scope.
- The Prayer Cord receives `prayer:manage` through the Unit Head role at the Prayer Unit scope. The legacy active-Prayer-Unit-Head membership check remains as a compatibility fallback.
- AGS, Financial Secretary, Treasurer, Brothers Cord, Sister & Welfare Cord, Family LCs, ordinary members and Unit Heads of other units do not receive prayer-request access.
- Super Administrator retains global access across both campuses in the shared database.
- Every prayer request read, status update, assignment, note and deletion is server-checked against the actor's live assignment and campus scope, and sensitive actions write audit records.

## Scope matching

`can(actor, permission, scope)` requires:

1. An authenticated, active actor. Graduated, suspended, deactivated and unauthenticated actors fail.
2. A live role assignment containing the permission.
3. A scope match:
   - SYSTEM assignments match any scope.
   - CAMPUS assignments match the same `campusId`.
   - UNIT assignments match the same `unitId`; campus-only resources are not accessible through a unit assignment.
   - FAMILY assignments match the same `familyId`.
   - DCG assignments match the same `dcgGroupId`.
4. A gender match when the assignment has a `genderScope` and the resource supplies `subjectGender`.

## Member record access

- `canReadMember(actor, member)` grants access to:
  - the actor's own profile;
  - a general campus administrator within their campus;
  - a Unit Head when the member has an active membership in that unit;
  - a Family LC when the member has an active membership in that family;
  - Brothers Cord for male records in their campus;
  - Sister & Welfare Cord for female records in their campus;
  - Super Administrator.
- `canReadMemberContact()` additionally requires `members:read.contact`, which only general campus administrators and Super Administrator hold by default.
- `canManageMember()` follows the same scope and gender rules.

## Designations

Tags are identification only. The approved tag catalogue is deliberately small and flat:

| Tag | Stored as | Display format |
|---|---|---|
| President | `PRESIDENT` | `President GK` / `President BOSSO` |
| Vice President | `VICE_PRESIDENT` | `Vice President GK` / `Vice President BOSSO` |
| General Secretary | `GENERAL_SECRETARY` | `General Secretary GK` / `General Secretary BOSSO` |
| Asst General Secretary | `ASSISTANT_GENERAL_SECRETARY` | `Asst General Secretary GK` / `Asst General Secretary BOSSO` |
| Financial Secretary | `FINANCIAL_SECRETARY` | `Financial Secretary GK` / `Financial Secretary BOSSO` |
| Treasurer | `TREASURER` | `Treasurer GK` / `Treasurer BOSSO` |
| Sister & Welfare Cord | `SISTER_WELFARE_CORD` | `Sister & Welfare Cord GK` / `Sister & Welfare Cord BOSSO` |
| Brothers Cord | `BROTHERS_CORD` | `Brothers Cord GK` / `Brothers Cord BOSSO` |
| FYB Cord | `FYB_CORD` | `FYB Cord GK` / `FYB Cord BOSSO` |
| Unit Cord | `UNIT_HEAD` | `<Unit Cord> GK` / `<Unit Cord> BOSSO`, e.g. `Prayer Cord GK` |
| Family LC | `FAMILY_HEAD` | `<Forum Name> Family LC GK` / `<Forum Name> Family LC BOSSO` |
| Unit Exco | `UNIT_EXECUTIVE` | `<Unit> Unit Exco GK` / `<Unit> Unit Exco BOSSO` |
| Family Exco | `FAMILY_EXECUTIVE` | `<Forum Name> Family Exco GK` / `<Forum Name> Family Exco BOSSO` |
| Assistant Brothers Cord | `ASSISTANT_BROTHERS_CORD` | `Assistant Brothers Cord GK` / `Assistant Brothers Cord BOSSO` |
| Assistant Sisters Cord | `ASSISTANT_SISTERS_CORD` | `Assistant Sisters Cord GK` / `Assistant Sisters Cord BOSSO` |

- Campus is appended only where the tag needs it. `GK` and `BOSSO` are the only campus abbreviations used.
- The Sister & Welfare Cord is one person with one combined `SISTER_WELFARE_CORD` tag. The old separate `SISTERS_CORD` and `WELFARE_CORD` tags are retired.
- The FYB Cord is the 500L Family LC. The same person holds `FAMILY_HEAD` and `FYB_CORD` on the same family-head record; there is no separate appointment or second person.
- Unit Heads receive `UNIT_HEAD`; the display resolves the unit's configured head designation, such as `Prayer Cord GK`, `Music Director BOSSO` or `Press/Media Cord GK`. Every Unit Head is a member of the campus Main House Executive Council.
- Other unit executives receive `UNIT_EXECUTIVE` and an official `positionTitle` on their `UnitMembership`. This is a classification/designation only; it grants no administrative access unless the Unit Head separately appoints the announcement-only role.
- Every Family LC receives `FAMILY_HEAD`. The 500L Family LC additionally receives `FYB_CORD` on the same person and family-head record.
- Other family executives receive `FAMILY_EXECUTIVE` and an official `positionTitle` on their `FamilyMembership`. This grants no administrative access unless the Family LC separately appoints the family announcement-only role.
- Announcement executives receive only `announcements:manage` in their unit or family. The role is removed when they leave, are removed from, or are reassigned away from that unit/family. Appointing an announcement executive to a new unit or family position still passes through the same hierarchy policy.
- Assistant Cords are recognition designations on the same member record. They are not separate Cord appointments and do not duplicate the member identity.
- Retired tags (`CAMPUS_EXCO`, `LEVEL_CORD`, `SISTERS_CORD`, `WELFARE_CORD`) are removed by migration. No new custom tag may be introduced without an approved catalogue change.

## Member discovery

- `/directory` supports name, official position, classification, unit, family and level searches.
- `birthdays:manage` controls birthday flyer generation, publication, exclusion and template versions. It is separate from member-read permissions and is granted to Super Administrators and the four general campus administrators (President, Vice-President, General Secretary, AGS); Unit Heads and Family Heads do not get it by default.
- `/dashboard/birthdays` and `/admin/birthdays` reuse member-read scope. Campus administrators see their campus; Unit Heads see their unit; Family LCs see their forum; Brothers Cord and Sister & Welfare Cord are gender-limited. Members always see only their own campus and never see a member who hid their birthday.
- `Unit Cord`, `Unit Exco`, `Family LC`, `Family Exco`, `Main House` and `300L Cord` resolve to the matching appointment records, not to a name-only match.
- Campus-scoped searches filter the shared database by campus. All-campus searches return both campuses; campus identity is never merged.

## Administrative assignment authority

- General campus administration remains limited to President, Vice President, General Secretary and Asst General Secretary. Assigning or removing positions is narrower: only President, Vice President or Super Administrator.
- Unit Heads manage only their unit; Family LCs manage only their family. Other unit or family executives have a designation and official position but no administrative access.
- Brothers Cord and Sister & Welfare Cord remain gender-restricted on the server.
- Every administrative action checks the authenticated admin context, the live assignment, campus scope, resource ownership, gender scope and the specific permission.

## Negative rules

- A tag without a role assignment grants nothing.
- Financial Secretary and Treasurer cannot manage members, programs or announcements.
- Unit Heads cannot manage another unit, a family, or the whole campus.
- Family LCs cannot manage a unit or another family.
- Cords cannot read or manage the opposite gender.
- Campus administrators cannot read another campus's restricted records.
- Super Administrator is not a substitute for ordinary campus leadership permission; it is a separate technical role.

## Permanent deletion

Permanent deletion of members, units, families, DCG cells and programs is reserved for the Super Administrator. Announcements have one narrow exception: the Super Administrator, or the Unit/Family LC or announcement executive responsible for that announcement's own unit/family, may permanently delete it. Campus-wide, cross-campus and DCG announcements remain Super Administrator-only. The server checks `system:manage`, an environment-backed Super Administrator session, or the announcement's exact unit/family scope before any destructive write. Each deletion requires a reason and writes an audit entry.

Bulk cleanup at `/super-admin/system/data-cleanup` uses the same `canPurge` gate. It can remove users, sessions, audit logs, DCG groups, announcements, programs, in-app notifications, sent-email records and stored files by campus and creation date/time. The audit log, email history and notification history pages also expose a Super Administrator-only clear action with the same reason and confirmation requirements. The server re-checks the selected filters and requires the exact phrase `DELETE SELECTED DATA`. Scoped administrators cannot use it.

## Account deletion review

Account deletion is a request workflow, never an immediate self-service delete. Members can request deletion and withdraw a pending request from `/settings`. A reviewer must hold `accounts:deletion.review` in the member's campus, or `system:manage`; self-review is rejected. Approval anonymises the account, ends live assignments and memberships, removes sessions and credentials, and preserves the audit trail.

Tests: `tests/unit/rbac.test.ts`, `tests/integration/account-deletion.test.ts`, `tests/unit/file-access.test.ts`, `tests/unit/announcements.test.ts`.

## Notification visibility

The notification inbox separates member and administrative records. Administrative notifications carry a campus/unit/family/DCG scope and are visible only to a recipient whose live assignment covers that scope. A campus administrator sees every administrative notification in their campus; a Unit Head sees only their unit; a Family LC only their family; a DCG facilitator only their DCG. A member without a live administrative assignment sees no Admin tab. Marking read, marking unread and mark-all are server-checked against the same scope. The Super Administrator may inspect all member and admin records through `/super-admin/system/notifications` without changing another user's read state.
