# Bulk cleanup

`/super-admin/system/data-cleanup` is a Super Administrator-only destructive tool. Use it when operational history has grown too large, when a test or launch cycle needs a clean slate, or when content must be cleared for a campus or time window.

It is separate from normal archive, deactivate and single-record delete actions.

## Access

The page and the server action both require `canPurge`: an active environment-backed Super Administrator session or an active `system:manage` assignment. Campus Presidents, Unit Heads and Forum Heads cannot use bulk cleanup, even when they can manage records in their own scope.

## Filters

- **Campus** — both campuses, GK or Bosso. A campus filter includes only records that belong to that campus. Global public announcements and system-created audit rows without an actor campus are excluded when a campus is selected.
- **Created from** — optional start date and time.
- **Created until** — optional end date and time.

Dates use each record's `createdAt`, not an event date. The action also re-checks the filters on the server.

## Data sets

| Data set | What is removed |
|---|---|
| Users and member records | User accounts and cascading sessions, accounts, memberships, applications, tags, leadership terms, family-head terms, attendance records, registrations and notifications. Personal files are queued for storage cleanup; organisation-owned files are kept. |
| Login sessions | Better Auth sessions for the matching users. |
| Audit logs | Audit entries in the selected time and campus scope. |
| DCG groups | DCG groups, memberships, role assignments and tags. Linked programs and announcements are removed with the group. |
| Announcements | Announcements in scope. Attachments are queued for storage cleanup. |
| Programs | Programs with registrations, attendance sessions, records and corrections. Attachments are queued. A linked announcement is unlinked, not deleted, unless announcements are also selected. |
| In-app notifications | Member notification records in scope. |
| Sent email records | Email delivery records, including retry state and provider responses, in scope. |
| Stored files | File metadata in scope. Cloudinary deletion jobs are queued first; the database row is removed only after Cloudinary confirms deletion. |

`Select every data set` applies all of the above. The exact confirmation phrase is `DELETE SELECTED DATA`. A reason is mandatory.

Each data-set row links to the delete form with that data set preselected. The audit log, email history and notification history pages also provide focused, collapsible clear actions for their own records. These use the same server-side `canPurge` check, reason and confirmation phrase.

On the audit page, the Super Administrator can check individual entries, select every entry on the current page, or enter a `From`/`Until` range. Checked rows take precedence over the date range; with no checked rows and no dates, every audit entry is removed. Selected-entry deletion is server-side and audited like the bulk cleanup page.

## Safety behaviour

- The server checks the actor, permission, campus, date range and confirmation phrase.
- The database work runs in one transaction with a longer timeout for bulk volume.
- Cloudinary cleanup is queued inside the same transaction and processed after commit. If storage is unavailable, jobs remain failed and file rows are retained rather than silently drifting.
- A `system.bulk_cleanup` audit entry records the filters, selected data sets, deleted counts, related counts and storage result.
- When audit logs are selected, the cleanup's own audit entry is written after the deletion so the action remains traceable.
- Permanent deletion cannot be undone. Export required records first.

## Tests

- `tests/unit/bulk-cleanup.test.ts` covers filter validation, the data-set list, confirmation, reason and authorization guards.
- `tests/integration/bulk-cleanup.test.ts` covers previews, campus isolation, DCG dependency removal, sessions, audit logs, notifications, email records and user deletion.
