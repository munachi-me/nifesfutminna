# Platform management

`/super-admin/system` is the Super Administrator control centre and is linked from the admin shell. It is deliberately separate from campus Main House administration.

## Navigation groups

- People: members, deleted accounts, applications, units, families, leadership.
- Operations: programs, announcements, attendance, services, reports.
- Communications: notifications, email delivery.
- Security: roles, access review, audit, alerts.
- Infrastructure: storage, cleanup and health, maintenance, bulk cleanup.

## Account deletion

Approval performs one transaction:

1. Queue personal Cloudinary assets as `AssetDeletionJob` rows.
2. Anonymise the `User`: name, email, phone, gender, department, level, location, matric number and photo; end assignments, tags, leadership terms, family-head terms and active memberships.
3. Delete sessions, linked Better Auth accounts and in-app notifications.
4. Scrub email delivery payloads and audit samples of personal identifiers.
5. Record `account.deletion.approve`.

After commit, deletion jobs run. A job only removes the database file row after Cloudinary reports success. Failures keep the row, record the error and schedule retry backoff. Organisational files (announcement/program attachments and scoped unit/family/campus documents) survive account deletion.

`/admin/deleted-accounts` lists anonymised accounts for audit and historical references. Those accounts are never part of active directories.

## Permanent deletion

Permanent deletion is restricted to the Super Administrator (`system:manage` or an environment-backed Super Administrator session). It is separate from member-requested account deletion and from normal archive/deactivate actions.

Available on the administration pages:

- DCG cells at `/admin/dcg`.
- Units at `/admin/units`.
- Campus families at `/admin/families`.
- Announcements at `/admin/announcements`.
- Programs at `/admin/programs`.
- Individual members at `/admin/members/[userId]`.

Every deletion requires a reason and records an audit entry. Destructive deletion is refused when it would orphan scoped content:

- DCG cells with programs or announcements.
- Units with programs, announcements, service requests or files.
- Families with programs, announcements or files.

Program deletion removes its registrations and attendance sessions/records by cascade. Announcement and program attachments are queued for Cloudinary cleanup before the database row is removed. Member deletion removes the account and personal records, queued email records, security events and personal assets; the append-only audit trail remains.

## Bulk cleanup

`/super-admin/system/data-cleanup` is a Super Administrator-only reset tool. It previews counts for users, sessions, audit logs, DCG groups, announcements, programs, notifications and stored files, filtered by campus and record creation time. Selected data is deleted in one transaction, storage deletion is queued through Cloudinary jobs, and a `system.bulk_cleanup` audit entry records the filters and results. The exact confirmation phrase is `DELETE SELECTED DATA`. See `docs/BULK_CLEANUP.md`.

## Cleanup and health

`/super-admin/system/cleanup` shows cleanup status counts, failed jobs, recent files and orphan candidates. Orphans are unreferenced files older than 24 hours; they are shown for review and are not automatically deleted. Super Administrators can retry failed jobs.

## Email delivery

`/super-admin/system/email` shows configuration status, delivery counters and recent `EmailDeliveryRecord` rows. The service retries bounded transient failures and records provider acceptance, attempts, next retry time and the last error. Retry actions are Super Administrator only.

## Storage

`/super-admin/system/storage` separates three facts:

- Live Cloudinary usage from the provider API (when configured).
- Indexed file metadata and total bytes tracked by this application.
- Historical `StorageUsageSnapshot` rows.

Cloudinary's free plan is a shared monthly credit pool across storage, bandwidth and transformations. The application never labels it as guaranteed storage.

## Notifications

`/super-admin/system/notifications` lists recent in-app notifications with recipient, category, read state and creation time. It is an operational view, not a second delivery channel.
