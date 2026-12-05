# Backups and Recovery

- `.github/workflows/backup.yml`: nightly (02:00 UTC) `pg_dump` → gzip → AES256 GPG encryption (passphrase from GitHub secret) → upload to private Drive backup location → POST status to `/api/system/backup-status` (CRON_SECRET) → alert on failure via `/api/system/alert`.
- Retention proposal (pending confirmation): daily 7 days, weekly 4 weeks, monthly 3 months.
- Keys/passphrases live in GitHub Secrets and a separate store — never in the repo or the backups themselves.
- GitHub schedules can be delayed or fail: monitor last successful backup (admin/system dashboard reads BackupRun) and alert when stale.
- Restore runbook: provision replacement PostgreSQL → retrieve + decrypt latest backup → `pg_restore`/`psql` → reconfigure app `DATABASE_URL` → verify accounts, memberships, attendance, programs, announcements, audit records → record the test in BackupRestoreTest. A backup is not proven until a restore test succeeds.
- Drive file contents need their own protection policy (separate from DB backups).
