# Roles and permissions

Designations and tags identify people. They never grant permissions. Permissions come from `RoleAssignment` rows and are checked by `src/lib/rbac/authorize.ts` on the server.

## Administrator authentication

Administrators do not receive separate accounts. A person registers through the normal member flow, signs in at `/admin/login` with that member email and password, then selects one active administrative position. The selected position is stored in a signed, HTTP-only admin-context cookie and revalidated against the live `RoleAssignment` on every admin request. Revoking or ending the assignment invalidates that admin context.

Only the campus President, campus Vice-President and the environment Super Administrator may grant or revoke administrative positions. A person cannot grant or remove their own administrative position. Assignments add a tag and a scoped role assignment to the same member record.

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
| `FAMILY_ANNOUNCEMENTS_EXECUTIVE` | FAMILY | `announcements:manage` only; appointed by the Forum Head |
| `MEMBER` | CAMPUS | No administrative permissions |

The four general campus administrators receive: `members:read`, `members:read.contact`, `members:manage`, `leadership:manage`, `tags:manage`, `units:manage`, `units:membership.decide`, `families:manage`, `families:membership.decide`, `families:head.assign`, `families:reassign`, `dcg:manage`, `programs:manage`, `programs:approve`, `announcements:manage`, `attendance:manage`, `attendance:mark`, `attendance:correct`, `services:manage`, `services:review`, `files:manage`, `files:read.private`, `audit:read` and `accounts:deletion.review`. The President, Vice-President and General Secretary additionally receive `prayer:manage`; AGS does not.

## Prayer request access

- Campus President, Vice-President and General Secretary receive `prayer:manage` at their campus scope.
- The Prayer Cord receives `prayer:manage` through the Unit Head role at the Prayer Unit scope. The legacy active-Prayer-Unit-Head membership check remains as a compatibility fallback.
- AGS, Financial Secretary, Treasurer, Brothers Cord, Sisters and Welfare Cord, Family Heads, ordinary members and Unit Heads of other units do not receive prayer-request access.
- Super Administrator retains global access across both campus databases.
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
  - a Forum Head when the member has an active membership in that family;
  - Brothers Cord for male records in their campus;
  - Sisters and Welfare Cord for female records in their campus;
  - Super Administrator.
- `canReadMemberContact()` additionally requires `members:read.contact`, which only general campus administrators and Super Administrator hold by default.
- `canManageMember()` follows the same scope and gender rules.

## Designations

Tags are seeded for President, Vice-President, General Secretary, Assistant General Secretary, Financial Secretary, Treasurer, Sisters Cord, Welfare Cord, Brothers Cord, FYB Cord, Unit Head, Forum Head, Unit Exco, Family Exco, Level Cord and Campus Exco.

- The Sisters and Welfare Cord is one person with both `SISTERS_CORD` and `WELFARE_CORD` tags.
- The FYB Cord is the 500L Forum Head. The same person holds `FAMILY_HEAD` and `FYB_CORD`; there is no separate appointment.
- Unit Heads receive `UNIT_HEAD` and `CAMPUS_EXCO`; every Unit Head is a member of the campus Main House Executive Council.
- Other unit executives receive `UNIT_EXECUTIVE` and an official `positionTitle` on their `UnitMembership`. This is a classification/designation only; it grants no administrative access unless the Unit Head separately appoints the announcement-only role.
- Every Forum Head receives `FAMILY_HEAD` and `LEVEL_CORD`. The 500L Forum Head additionally receives `FYB_CORD` and `CAMPUS_EXCO` on the same person and family-head record.
- Other family executives receive `FAMILY_EXECUTIVE` and an official `positionTitle` on their `FamilyMembership`. This grants no administrative access unless the Forum Head separately appoints the family announcement-only role.
- Announcement executives receive only `announcements:manage` in their unit or family. The role is removed when they leave, are removed from, or are reassigned away from that unit/family.

## Member discovery

- `/directory` supports name, official position, classification, unit, family and level searches.
- `/birthdays` and `/admin/birthdays` reuse member-read scope. Campus administrators see their campus; Unit Heads see their unit; Forum Heads see their forum; Brothers Cord and Sisters and Welfare Cord are gender-limited. Members always see only their own campus and never see a member who hid their birthday.
- `300L Cord`, `Unit Exco`, `Family Exco`, `Campus Exco`, `Unit Head` and `Level Cord` resolve to the matching appointment records, not to a name-only match.
- Campus-scoped searches use only that campus database. All-campus searches query both databases, merge results and show a warning when one campus is unavailable.

## Administrative assignment authority

- General campus administration remains limited to President, Vice-President, General Secretary and Assistant General Secretary. Assigning or removing positions is narrower: only President, Vice-President or Super Administrator.
- Unit Heads manage only their unit; Forum Heads manage only their family. Other unit or family executives have a designation and official position but no administrative access.
- Brothers Cord and Sisters and Welfare Cord remain gender-restricted on the server.
- Every administrative action checks the authenticated admin context, the live assignment, campus scope, resource ownership, gender scope and the specific permission.

## Negative rules

- A tag without a role assignment grants nothing.
- Financial Secretary and Treasurer cannot manage members, programs or announcements.
- Unit Heads cannot manage another unit, a family, or the whole campus.
- Forum Heads cannot manage a unit or another family.
- Cords cannot read or manage the opposite gender.
- Campus administrators cannot read another campus's restricted records.
- Super Administrator is not a substitute for ordinary campus leadership permission; it is a separate technical role.

## Permanent deletion

Permanent deletion of members, units, families, DCG cells and programs is reserved for the Super Administrator. Announcements have one narrow exception: the Super Administrator, or the Unit/Forum Head or announcement executive responsible for that announcement's own unit/family, may permanently delete it. Campus-wide, cross-campus and DCG announcements remain Super Administrator-only. The server checks `system:manage`, an environment-backed Super Administrator session, or the announcement's exact unit/family scope before any destructive write. Each deletion requires a reason and writes an audit entry.

Bulk cleanup at `/super-admin/system/data-cleanup` uses the same `canPurge` gate. It can remove users, sessions, audit logs, DCG groups, announcements, programs, in-app notifications, sent-email records and stored files by campus and creation date/time. The audit log, email history and notification history pages also expose a Super Administrator-only clear action with the same reason and confirmation requirements. The server re-checks the selected filters and requires the exact phrase `DELETE SELECTED DATA`. Scoped administrators cannot use it.

## Account deletion review

Account deletion is a request workflow, never an immediate self-service delete. Members can request deletion and withdraw a pending request from `/settings`. A reviewer must hold `accounts:deletion.review` in the member's campus, or `system:manage`; self-review is rejected. Approval anonymises the account, ends live assignments and memberships, removes sessions and credentials, and preserves the audit trail.

Tests: `tests/unit/rbac.test.ts`, `tests/integration/account-deletion.test.ts`, `tests/unit/file-access.test.ts`, `tests/unit/announcements.test.ts`.

## Notification visibility

The notification inbox separates member and administrative records. Administrative notifications carry a campus/unit/family/DCG scope and are visible only to a recipient whose live assignment covers that scope. A campus administrator sees every administrative notification in their campus; a Unit Head sees only their unit; a Forum Head only their family; a DCG facilitator only their DCG. A member without a live administrative assignment sees no Admin tab. Marking read, marking unread and mark-all are server-checked against the same scope. The Super Administrator may inspect all member and admin records through `/super-admin/system/notifications` without changing another user's read state.
