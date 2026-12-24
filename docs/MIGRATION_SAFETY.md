# Exclusive-position migration safety

The exclusive-position migration (`20261208090000_exclusive_position_holders`)
adds partial unique indexes so a campus position, unit head role or family head
role cannot have two active holders at the same time.

## Before applying or relying on it

Run the read-only audit against the target database:

```bash
npx dotenv -e .env.local -- npm run db:audit-exclusive-positions
```

The command exits with status `1` when any active duplicate exists and prints
the affected kind (campus, unit or family), campus, position and user IDs. It
does not end, delete or reassign anything.

The same exclusive-position data is also exposed read-only through the
`ExclusivePositionConflict` database view added by
`20261209010000_exclusive_position_conflict_view`. Use it from an SQL client for
a manual review:

```sql
SELECT * FROM "ExclusivePositionConflict";
```

## Global record duplicate audit

The application writes some records outside a campus scope (email delivery,
notifications, audit, administrative alerts, storage snapshots and backup runs).
Run the read-only duplicate audit before applying migrations or when
investigating repeated jobs:

```bash
npx dotenv -e .env.local -- npm run db:audit-global-duplicates
```

It prints confirmed duplicate groups and groups requiring manual review, with
record IDs, campus associations and timestamps. It never inserts, updates,
deletes or merges. Use `-- --json` for machine-readable output and
`-- --strict` to exit `1` when a confirmed duplicate exists. Historical records
are reported, not cleaned automatically; a human must decide whether a match is
a repeated request or two legitimate events. A skipped idempotency-key check
means the target database has not yet applied `20261224120000_global_record_idempotency`.

## If duplicates are found

Review the named records with the affected campus leadership before applying
the constraint migration. End the superseded assignment explicitly through the
normal administrative flow so the change is audited, rather than editing the
migration or deleting rows.

## History is preserved

The original migration ends duplicate assignments by setting `effectiveUntil`,
`endedAt`, or the membership head role. It does not delete users, historical
assignments, family terms or audit rows. The current schema keeps the same
history model: ended records remain queryable, and active records are selected
with `effectiveUntil IS NULL`, `endedAt IS NULL`, or `status = 'ACTIVE'`.
