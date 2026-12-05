# Backups and recovery

- `.github/workflows/backup.yml` runs nightly at 02:00 UTC: `pg_dump` → gzip → AES256 GPG encryption → GitHub Actions artifact upload → status POST to `/api/system/backup-status` → failure alert to `/api/system/alert`.
- Retention proposal (pending owner confirmation): daily 7 days, weekly 4 weeks, monthly 3 months.
- Passphrases live in GitHub Secrets and a separate store, never in the repository or the backup itself.
- GitHub schedules can be delayed or fail. Monitor the last successful run and alert when stale.
- Restore runbook: provision PostgreSQL → retrieve and decrypt the latest backup → `pg_restore`/`psql` → update `DATABASE_URL` → verify accounts, memberships, attendance, programs, announcements and audit records → record the test in `BackupRestoreTest`.
- A backup is not proven until a restore test succeeds.
