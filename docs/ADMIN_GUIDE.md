# Administrator guide

## Signing in

Administrators are members. There is no separate administrator account to create.

1. Register normally and sign in to the member portal.
2. Open `/admin/login`.
3. Enter the same member email and password.
4. Select one active administrative position.

The selected position is stored in a signed, HTTP-only admin-context cookie. The unified admin area shows only the sections that position allows. Every page and action re-checks the live assignment and permission on the server, so removing the assignment ends access immediately.

A member with no active position sees "No active administrative position is available for that account."

## Assigning administrative positions

Open `/admin/members`, choose a member, then open that member's administration page. Only the campus President, campus Vice-President or Super Administrator may assign or remove positions. Nobody can grant or remove their own position. The assignment adds the position tag and the scoped role assignment to the same member record.

## Super Administrator

The Super Administrator is an environment credential, not a member account. Sign in at `/admin/super-login` with `SAU` and `SAP` from the deployment environment. Leave both unset to disable this login. The Super Administrator can review members, assign positions, manage roles and permissions, and read the audit log. The `SUPER_ADMIN` role cannot be granted to a member.

`/admin/system` is for trusted technical administration: roles and permissions, storage, backups, incidents, alerts and failed email deliveries. Super Administrator is not a substitute for campus leadership access.

Records the Super Administrator creates (for example a DCG group, program, announcement or attendance session) are attributed to the system actor. Their creator/opener foreign key is null, and the audit log records `actorType: SYSTEM` with the `super_admin` label. Attendance corrections made by this identity display as "System administrator".

## General campus administrators

President, Vice-President, General Secretary and AGS can manage their own campus:

- member records and status, subject to audit;
- Main House leadership records and tags;
- units and unit membership decisions;
- families and family membership decisions;
- campus programs and announcements;
- campus attendance and corrections;
- service requests and reports;
- audit records for their campus.

They cannot read another campus's restricted records.

## Unit Heads

Open `/admin/units/[unitId]`. You can manage your unit's membership applications, member records, announcements, programs, attendance and reports. You cannot open another unit's administrative data or manage the whole campus.

## Family Heads

Open `/admin/families/[familyId]`. You can manage your family's applications, member information, announcements, programs, attendance and reports. You cannot access another family.

## Brothers Cord and Sisters and Welfare Cord

Your access is limited by gender and campus. Brothers Cord handles brothers' records; Sisters and Welfare Cord handles sisters' records. The server rejects opposite-gender requests even if a URL is typed directly.

## Attendance

Open a session for a program, display the one static QR code, and close the session when the event ends. Manual marking is the fallback. Corrections require `attendance:correct`, a reason and an audit record.

## Services

External requests arrive from the public service form. The relevant unit reviews and authorized leadership approves. Status history is retained.

## Account deletion requests

Open `/admin/account-deletion-requests`. Review pending member requests within your campus. You cannot review your own request. Approval anonymises the member, ends live access and preserves the audit trail; rejection leaves the account active and records the decision note. This action requires `accounts:deletion.review` or `system:manage`.

## Council and tags

Main House positions are configurable. Assigning a tag identifies a person; it does not grant access. Grant access separately through a role assignment.
