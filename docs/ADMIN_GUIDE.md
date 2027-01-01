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

Open `/admin/members`, choose a member, then open that member's administration page. Only the campus President, campus Vice President or Super Administrator may assign or remove positions. Nobody can grant or remove their own position. The assignment adds the approved position tag and the scoped role assignment to the same member record.

## Super Administrator

The Super Administrator is an environment credential, not a member account. Sign in at `/super-admin/login` with `SAU` and `SAP` from the deployment environment. Leave both unset to disable this login. The Super Administrator can review members, assign positions, manage roles and permissions, and read the audit log. The `SUPER_ADMIN` role cannot be granted to a member.

`/super-admin/system` is for trusted technical administration: roles and permissions, storage, backups, incidents, alerts and failed email deliveries. Super Administrator is not a substitute for campus leadership access.

Records the Super Administrator creates (for example a DCG group, program, announcement or attendance session) are attributed to the system actor. Their creator/opener foreign key is null, and the audit log records `actorType: SYSTEM` with the `super_admin` label. Attendance corrections made by this identity display as "System administrator".

## General campus administrators

President, Vice President, General Secretary and AGS can manage their own campus:

- member records and status, subject to audit;
- Main House leadership records and tags;
- units and unit membership decisions;
- families and family membership decisions;
- campus programs and announcements;
- campus attendance and corrections;
- service requests and reports;
- audit records for their campus.

They cannot read another campus's restricted records. Prayer-request management is narrower: only the President, Vice President and General Secretary receive it at campus scope. AGS does not.


## Unit Heads

Open `/admin/units/[unitId]`. You can manage your unit's membership applications, member records, announcements, programs, attendance and reports. You cannot open another unit's administrative data or manage the whole campus.

Use **Announcement executives** on the unit page to appoint an active unit member as a `UNIT_EXECUTIVE`. The appointment adds the unit tag and an announcement-only role: the person can create, update and delete that unit's announcements but receives no member, program, attendance or other unit administration. Remove the appointment from the same card; it also ends automatically when the member leaves or is removed from the unit.

## Family LCs

Open `/admin/families/[familyId]`. You can manage your family's applications, member information, announcements, programs, attendance and reports. You cannot access another family.

Use **Announcement executives** on the family page to appoint an active family member as a `FAMILY_EXECUTIVE`. The appointment is announcement-only. Remove it from the same card; it also ends when the member is removed from or reassigned away from the family.

## Brothers Cord and Sister & Welfare Cord

Your access is limited by gender and campus. Brothers Cord handles brothers' records; Sister & Welfare Cord handles sisters' records. The server rejects opposite-gender requests even if a URL is typed directly.

## Attendance

Open a session for a program, display the one static QR code, and close the session when the event ends. Manual marking is the fallback. Corrections require `attendance:correct`, a reason and an audit record.

Open **Attendance → Follow-up** to see active members who did not check in for a selected session. The list ranks members by consecutive absences across the last six sessions of the same program. Use it for pastoral follow-up, not discipline. An excused record counts as attendance for the streak calculation.

## Forum promotion

Campus administrators with both `members:manage` and `families:reassign` can open **Forum promotion** at `/admin/forum-promotion`. Choose a campus, current level and target level, then optionally select one forum or preview all forums at that level.

The preview shows each affected forum, its current level, its resulting level and its members. Family LCs are not skipped: they advance with their forum, so a 500L Family LC remains the Family LC and automatically holds the FYB Cord designation.

Applying the promotion requires a reason and the exact phrase `PROMOTE FORUM`. The action updates the forum's `academicLevel` and each active member's academic level in one transaction, re-syncs the Family LC/FYB Cord tags and writes the audit row in that same transaction. A preview token is recomputed from the current forum and membership rows before the update, so a stale preview is rejected with a refresh message. It does not rename, merge or duplicate a forum, and it does not create a new family membership. Forum identity, forum ID, Family LC terms and membership history are preserved.

Each campus advances independently because the academic level belongs to the campus forum record, not the shared family identity. When a campus has no 100L forum left after promotion, the system creates the incoming 100L **Freshers** forum. The whole change is audited as `forum.promote` or `forum.demote`, including before/after forum levels and the affected member sample.

## Application decisions

Pending unit applications, forum applications and membership exit requests can be approved or rejected/reviewed from the row action menu or as a bulk selection. Bulk decisions keep the campus recorded on each selection, continue after an individual failure, return the successful and unsuccessful `campus:record` ids, and refresh the filtered list in place without a redirect. Unsuccessful selections remain selected so they can be reviewed again.

## Training records and certificates

Open **Training records** to issue a completion record for a member. Enter the training title yourself; the Cardinal Programs are reference names, not a fixed list. A completion can optionally link to a program and carries a completion date and notes.

Each record receives a unique certificate code. The member can download a PDF from **My certificates**, and anyone with the code can verify it at `/certificates/[code]`. PDF downloads are restricted to the member and authorised campus administrators. Issuing a certificate is audited.

## Program reminders and calendar

The scheduled maintenance cron removes expired birthday flyers, birthday notes and their notifications, publishes eligible birthday flyers, and sends in-app and email reminders for programs starting within 24 hours and again within 2 hours. Members can disable program notifications in Settings. Reminder dispatches are idempotent: the same member receives each reminder kind once per program.

### Notification inbox

`/admin/notifications` and `/notifications` use the same inbox with two primary categories: **Member** and **Admin**. Admin is shown only when the signed-in member has a live administrative assignment. Admin notices are scoped on the server: a campus administrator sees campus-wide notices for their campus, a Unit Head sees only their unit, a Family LC only their family and a DCG facilitator only their DCG. The All/Unread/Read filters and the mark-all action apply only to the selected category and authorized scope. Opening a record marks it read; the row action toggles read/unread. The Super Administrator history page at `/super-admin/system/notifications` exposes the same Member/Admin split for inspection, without changing another user's read state.

Members can add a program to Google Calendar, Apple Calendar or another calendar app from the member programs page. The download is an `.ics` file and requires an authenticated member who is eligible for that program.

## Services

External requests arrive from the public service form. The relevant unit reviews and authorized leadership approves. Status history is retained. Campus administrators open the campus service list at `/admin/campuses/[campusKey]/services`; the list is limited to that campus. The `updated=1` query displays the success state after a status change.

## Prayer requests

Public visitors submit private prayer requests at `/prayer-request`. The request is stored in the shared database and routed to the authorised Prayer Unit teams on both campuses. The inbox is shared because the request itself is not campus-bound.

Authorised prayer-request managers are:

- the campus President, Vice President and General Secretary, within their campus;
- the campus Prayer Cord, through the Prayer Unit scope;
- the Super Administrator, across both campuses.

AGS, other Unit Heads, Family Heads, ordinary members and the gender cords cannot open prayer requests. Open `/admin/campuses/[campusKey]/prayer-requests` (or the global `/admin/prayer-requests` route). The server checks the live role assignment, campus scope and Prayer Unit scope before returning any request. Status changes, assignment, internal notes and deletion are audited; permanent deletion remains Super Administrator-only. Do not copy or forward prayer-request content.

## Account deletion requests

Open `/super-admin/deleted-accounts` as the Super Administrator. Ordinary administrators do not receive this page. Review pending member requests within your campus. You cannot review your own request. Approval queues personal Cloudinary deletions, anonymises the member, ends live access, scrubs email payloads and preserves a non-identifying audit trail; rejection leaves the account active and records the decision note. This action requires `accounts:deletion.review` or `system:manage`.

Anonymised accounts appear in the deleted-accounts history and never in active directories. Personal files are removed after Cloudinary confirms deletion; organisational attachments and scoped documents remain.

## Announcements and programs

Use the composer to enter your own title and rich-text content. Choose an audience that matches your permission. Attachments accept images, PDFs and documents within configured limits; audio and video are rejected. Program records create one linked announcement automatically; you can also link an existing unlinked program from the announcement composer.

Publish when ready. Draft and archived announcements are not visible to their audience. Pinned announcements appear first until their expiry date.

## Attendance sessions

Open a session, share the single static QR code for the whole event, and close the session when it ends. Reopen a session only when you need to accept late check-ins; reopening is audited. Duplicate check-ins are rejected by the database. Corrections require a reason.

## Reports

Open `/admin/reports` or use the export links on list pages. CSV, XLSX and PDF exports apply the same campus, unit, family and gender scope as the page. Contact columns require the separate contact permission. Every export is audited.

## Permanent deletion

Only the Super Administrator sees permanent delete controls for DCG cells, units, campus families, programs and individual member accounts. Announcements are the one scoped exception: a Unit Head, Family LC or announcement executive can delete an announcement belonging to their own unit/family, while campus-wide, cross-campus and DCG announcements remain Super Administrator-only. Enter a reason and confirm the destructive dialog. Units, families and DCG cells that still have programs, announcements, service requests or files must be cleaned up or deactivated first. Deletion is irreversible; audit history is preserved.

For bulk deletion, open **System → Bulk cleanup**. Filter by campus and creation date/time, preview matching counts, select data sets, enter a reason and type `DELETE SELECTED DATA`. This can clear users, sessions, audit logs, DCG groups, announcements, programs, in-app notifications, sent-email records and stored files. The audit log, email history and notification history pages also have focused clear buttons for their own records. Storage cleanup is queued through Cloudinary deletion jobs. See `docs/BULK_CLEANUP.md`.

## System administration

`/super-admin/system` is reserved for the Super Administrator. It covers role and access review, files, email delivery, notifications, cleanup and health, deleted accounts, reports, alerts and maintenance. Campus administrators do not receive system administration through a Main House position.

## Council and tags

Main House positions are configurable. Assigning a tag identifies a person; it does not grant access. Grant access separately through a role assignment.
