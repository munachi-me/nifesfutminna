# Roles and permissions

Designations and tags identify people. They never grant permissions. Permissions come from `RoleAssignment` rows and are checked by `src/lib/rbac/authorize.ts` on the server.

## Administrator authentication

Administrators do not receive separate accounts. A person registers through the normal member flow, signs in at `/admin/login` with that member email and password, then selects one active administrative position. The selected position is stored in a signed, HTTP-only admin-context cookie and revalidated against the live `RoleAssignment` on every admin request. Revoking or ending the assignment invalidates that admin context.

Only the campus President, campus Vice-President and the environment Super Administrator may grant or revoke administrative positions. A person cannot grant or remove their own administrative position. Assignments add a tag and a scoped role assignment to the same member record.

The Super Administrator is an environment credential (`SAU`/`SAP`), not a `User` row and not a member account. It signs in at `/admin/super-login`, cannot be granted to a member, and is used for member, position, role, permission, security and audit maintenance. The `SUPER_ADMIN` role row remains reserved for that environment identity; granting it through member administration is rejected.

## Role templates

| Role | Scope | Administrative permissions |
|---|---|---|
| `SUPER_ADMIN` | SYSTEM | All permissions, including `system:manage`, `roles:manage`, `storage:manage` and audit access |
| `CAMPUS_PRESIDENT` | CAMPUS | General campus administration |
| `CAMPUS_VICE_PRESIDENT` | CAMPUS | General campus administration |
| `CAMPUS_GENERAL_SECRETARY` | CAMPUS | General campus administration |
| `CAMPUS_AGS` | CAMPUS | General campus administration |
| `CAMPUS_FINANCIAL_SECRETARY` | CAMPUS | `members:read` only; no administration |
| `CAMPUS_TREASURER` | CAMPUS | `members:read` only; no administration |
| `CAMPUS_SISTERS_WELFARE_CORD` | CAMPUS, gender FEMALE | `members:read.sisters`, `members:manage.sisters` |
| `CAMPUS_BROTHERS_CORD` | CAMPUS, gender MALE | `members:read.brothers`, `members:manage.brothers` |
| `UNIT_HEAD` | UNIT | Unit management, unit membership decisions, unit programs/announcements/attendance, scoped member read and private files |
| `FAMILY_HEAD` | FAMILY | Family management, family membership decisions, family programs/announcements/attendance, scoped member read and private files |
| `UNIT_ANNOUNCEMENTS_EXECUTIVE` | UNIT | `announcements:manage` only; appointed by the Unit Head |
| `FAMILY_ANNOUNCEMENTS_EXECUTIVE` | FAMILY | `announcements:manage` only; appointed by the Family Head |
| `MEMBER` | CAMPUS | No administrative permissions |

The four general campus administrators receive: `members:read`, `members:read.contact`, `members:manage`, `leadership:manage`, `tags:manage`, `units:manage`, `units:membership.decide`, `families:manage`, `families:membership.decide`, `families:head.assign`, `families:reassign`, `dcg:manage`, `programs:manage`, `programs:approve`, `announcements:manage`, `attendance:manage`, `attendance:mark`, `attendance:correct`, `services:manage`, `services:review`, `files:manage`, `files:read.private`, `audit:read` and `accounts:deletion.review`.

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
  - a Family Head when the member has an active membership in that family;
  - Brothers Cord for male records in their campus;
  - Sisters and Welfare Cord for female records in their campus;
  - Super Administrator.
- `canReadMemberContact()` additionally requires `members:read.contact`, which only general campus administrators and Super Administrator hold by default.
- `canManageMember()` follows the same scope and gender rules.

## Designations

Tags are seeded for President, Vice-President, General Secretary, Assistant General Secretary, Financial Secretary, Treasurer, Sisters Cord, Welfare Cord, Brothers Cord, FYB Cord, Unit Head and Family Head.

- The Sisters and Welfare Cord is one person with both `SISTERS_CORD` and `WELFARE_CORD` tags.
- The FYB Cord is the 500L Family Head. The same person holds `FAMILY_HEAD` and `FYB_CORD`; there is no separate appointment.
- Unit Heads receive `UNIT_HEAD` and are members of the campus Main House Executive Council. Other unit executives receive no tag or access unless the Unit Head appoints them as a `UNIT_EXECUTIVE` with the announcement-only role.
- Family Heads may appoint a `FAMILY_EXECUTIVE` with the family announcement-only role. This appointment does not grant member, program, attendance or other family administration.
- Announcement executives receive only `announcements:manage` in their unit or family. The role is removed when they leave, are removed from, or are reassigned away from that unit/family.

## Administrative assignment authority

- General campus administration remains limited to President, Vice-President, General Secretary and Assistant General Secretary. Assigning or removing positions is narrower: only President, Vice-President or Super Administrator.
- Unit Heads manage only their unit; Family Heads manage only their family. Other unit or family executives receive no administrative tag or access.
- Brothers Cord and Sisters and Welfare Cord remain gender-restricted on the server.
- Every administrative action checks the authenticated admin context, the live assignment, campus scope, resource ownership, gender scope and the specific permission.

## Negative rules

- A tag without a role assignment grants nothing.
- Financial Secretary and Treasurer cannot manage members, programs or announcements.
- Unit Heads cannot manage another unit, a family, or the whole campus.
- Family Heads cannot manage a unit or another family.
- Cords cannot read or manage the opposite gender.
- Campus administrators cannot read another campus's restricted records.
- Super Administrator is not a substitute for ordinary campus leadership permission; it is a separate technical role.

## Permanent deletion

Permanent deletion of members, units, families, DCG cells and programs is reserved for the Super Administrator. Announcements have one narrow exception: the Super Administrator, or the Unit/Family Head or announcement executive responsible for that announcement's own unit/family, may permanently delete it. Campus-wide, cross-campus and DCG announcements remain Super Administrator-only. The server checks `system:manage`, an environment-backed Super Administrator session, or the announcement's exact unit/family scope before any destructive write. Each deletion requires a reason and writes an audit entry.

Bulk cleanup at `/admin/system/data-cleanup` uses the same `canPurge` gate. It can remove users, sessions, audit logs, DCG groups, announcements, programs, in-app notifications, sent-email records and stored files by campus and creation date/time. The audit log, email history and notification history pages also expose a Super Administrator-only clear action with the same reason and confirmation requirements. The server re-checks the selected filters and requires the exact phrase `DELETE SELECTED DATA`. Scoped administrators cannot use it.

## Account deletion review

Account deletion is a request workflow, never an immediate self-service delete. Members can request deletion and withdraw a pending request from `/settings`. A reviewer must hold `accounts:deletion.review` in the member's campus, or `system:manage`; self-review is rejected. Approval anonymises the account, ends live assignments and memberships, removes sessions and credentials, and preserves the audit trail.

Tests: `tests/unit/rbac.test.ts`, `tests/integration/account-deletion.test.ts`, `tests/unit/file-access.test.ts`, `tests/unit/announcements.test.ts`.
