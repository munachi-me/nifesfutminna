# Backups and recovery

## Schedule

- `.github/workflows/backup.yml` runs on the first day of each month at 02:00 UTC (`0 2 1 * *`).
- The workflow can also be started manually from **Actions → Monthly database backup → Run workflow**.
- GitHub Actions schedules can be delayed or skipped. A delayed run is not evidence that the backup failed.

## What the workflow does

1. Runs `pg_dump` against the direct `DATABASE_URL`.
2. Compresses the SQL dump with gzip.
3. Encrypts the compressed dump with AES256 GPG symmetric encryption using `BACKUP_PASSPHRASE`.
4. Deletes the unencrypted dump from the runner.
5. Uploads only the encrypted `backup.sql.gz.gpg` file as the `db-backup-<run_id>` workflow artifact.
6. Records the result through `/api/system/backup-status` in the `BackupRun` table.
7. Sends a `BACKUP_FAILURE` alert through `/api/system/alert` when any earlier step fails.

The database URL, GPG passphrase, app URL and cron secret are stored in GitHub Secrets. The passphrase is also kept in a separate secure store. Secrets are never written to the repository or the artifact.

## Retention

No custom `retention-days` value is set on the artifact upload. Artifact retention therefore follows this public repository's GitHub Actions artifact retention setting, which currently uses GitHub's default of 90 days. Change the repository setting or add an explicit `retention-days` value if the owner approves a different retention period.

## Monitoring

- Every run posts its final status to `/api/system/backup-status`. Successful runs are stored as `SUCCESS`; all other results are stored as `FAILED`.
- A failed run also posts a `BACKUP_FAILURE` entry to `/api/system/alert`. These alerts appear in the Super Admin system alerts view.
- No automatic stale-backup threshold is currently implemented. There is therefore no daily threshold that can misread a healthy monthly schedule as a missed backup. Check the latest successful `BackupRun` manually, or add a monthly-aware overdue check (for example, alert after more than one monthly cycle plus a grace period) if automatic stale detection is required.

## Restore runbook

1. Provision a PostgreSQL database.
2. Download the latest `db-backup-<run_id>` artifact.
3. Decrypt it: `gpg --decrypt --output backup.sql.gz backup.sql.gz.gpg`.
4. Decompress it: `gunzip backup.sql.gz`.
5. Restore it: `psql "$DATABASE_URL" < backup.sql`.
6. Update the application `DATABASE_URL` and `DATABASE_URL_POOLED` values.
7. Verify accounts, memberships, attendance, programs, announcements, audit records and file metadata.
8. Record the restore test in `BackupRestoreTest`.

A backup is not proven until a restore test succeeds.
