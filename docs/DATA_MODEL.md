# Data model

`prisma/schema.prisma` is the source of truth. Migrations live in `prisma/migrations`.

## Identity and access

- `User` — profile, campus, gender, academic level, birthday day/month, birthday visibility, status (`ACTIVE`, `SUSPENDED`, `GRADUATED`, `DEACTIVATED`). `username` stores the display handle, while `usernameNormalized` stores its lowercase form and enforces case-insensitive uniqueness. `onboardingCompletedAt` marks the end of progressive onboarding. A database check constraint requires both birthday fields or neither and never stores a birth year.
- Better Auth tables — `Session`, `Account`, `Verification`.
- `Role`, `Permission`, `RolePermission` — role templates and permission catalog.
- `RoleAssignment` — user + role + scope (`SYSTEM`, `CAMPUS`, `UNIT`, `FAMILY`, `DCG`), optional campus/unit/family/DCG IDs, optional gender scope and effective dates.
- `ExecutiveAssignment` — one row per executive position held or previously held. Stores `category` (`MAIN_HOUSE`, `UNIT_HEAD`, `UNIT_EXCO`, `FORUM_HEAD`, `FORUM_EXCO`, `ASSISTANT_BROTHERS_CORD`, `ASSISTANT_SISTERS_CORD`), title, campus/unit/family scope, classification booleans, gender eligibility, active/ended status, timestamps, assigner, reason and the `sourceType`/`sourceId` link to the operational record. The operational tables remain the source of truth; the ledger records classification and history. A PostgreSQL trigger enforces the combination rules and serializes concurrent writes.
- `DcgMembership` — one row per user and cell. A partial unique index enforces at most one `ACTIVE` membership per user; transfers mark the previous row `REMOVED` before activating the new cell.
- `Tag`, `UserTag` — designations such as President or FYB Cord. Identification only.
- `SecurityEvent`, `AccountStatusHistory`, `ProfileChangeHistory`.
- `AccountDeletionRequest` — member request, decision status (`PENDING`, `APPROVED`, `REJECTED`, `WITHDRAWN`), reviewer, decision note and `cleanupCompletedAt`. `User.anonymizedAt` marks irreversible anonymisation.

## Organization

- `Campus` — GK and Bosso only.
- `CampusLeadershipPosition` — configurable Main House positions per campus. `category`, `countsAsMainHouse` and `genderEligibility` classify the position; Brothers Cord and Sisters and Welfare Cord carry their gender eligibility.
- `LeadershipAssignment` — who holds a campus position, with effective dates.
- `Unit` — nine units per campus; Choir carries the TLH alias and Music Director head designation.
- `UnitMembership` (`role`, optional `positionTitle` for non-head executives, `positionCategory` for Unit Head/Unit Exco), `UnitMembershipApplication`.
- `FamilyIdentity` — permanent forum name (Shalom, Parah, Rehoboth, Glory, Beacon, Freshers). It does not store the academic level.
- `CampusFamily` — separate campus instance of a forum identity. Its `academicLevel` is the campus-specific current level, so GK and Bosso advance independently.
- `FamilyMembership` (`role`, optional `positionTitle` for non-head executives, `positionCategory` for Forum Head/Forum Exco), `FamilyMembershipApplication`, `FamilyHeadTerm` (`category` defaults to `FORUM_HEAD`).
- `DcgGroup`, `DcgMembership` — GK only.

## Programs and announcements

- `ProgramReminder` — one row per program, member and reminder kind (`24H` or `2H`). The unique key makes reminder dispatch idempotent.
- `TrainingCompletion` — member, optional program, free-text training title, completion date, notes, issuer and a unique certificate code.
- `Program` — campus/unit/forum/DCG scope, free-text title, status, schedule, capacity. `BOTH_CAMPUSES` programs have `campusId = null` and one `ProgramSession` per campus.
- `ProgramSession` — one dated occurrence of a program at a campus, with its own venue, time window, attendance switch and status.
- `ProgramRegistration`.
- `Announcement` — audience (`PUBLIC`, `ALL_MEMBERS`, `BOTH_CAMPUSES`, `CAMPUS`, `UNIT`, `FAMILY`, `DCG`), free-text title/content, pinned, expiry, publication status, attachments and an optional one-to-one `programId`. Rich text is stored sanitized; rendering sanitizes legacy rows again.
- `StoredFile` — provider key, resource type, format, MIME type, size, checksum, owner/uploader, campus/unit/family scope, linked program/announcement, public/private visibility and category. Audio and video are not accepted.
- Cardinal Programs are stored as a `SystemSetting` reference list, not an enum.

## Storage, cleanup and notifications

- `FileAccessAudit` — file, actor, granted/denied and reason.
- `AssetDeletionJob` — durable provider deletion job with resource type, visibility, attempts, status (`PENDING`, `RUNNING`, `SUCCEEDED`, `FAILED`, `SKIPPED`), retry time and error.
- `StorageUsageSnapshot` — provider usage, bandwidth, transformations and credits.
- `EmailDeliveryRecord` — recipient, template, category, related user/entity, dedupe key, provider acceptance, attempts, status, retry time, error and scrubbed body fields.
- `BirthdayNote` — sender, recipient, plain-text message (1–500 characters), privacy (`PUBLIC`, `CELEBRANT_ONLY`, `ANONYMOUS`), optional read timestamp, next-Nigerian-midnight expiry, optional unique client idempotency key and creation timestamp. `senderId` is retained for rate limiting and abuse handling but is never projected for anonymous notes. A database check enforces message length and distinct sender/recipient; access queries require `expiresAt > now`.
- `Notification` — in-app recipient, title, body, category, link, read state, optional `expiresAt`, optional `birthdayNoteId` and an optional unique `dedupeKey` for idempotent reminders. Categories include `BIRTHDAY`. A deleted birthday note cascades its notification; expired notifications are hidden from inbox queries before cleanup. `recipientContext` separates `MEMBER` from `ADMIN`; `recipientScopeType` (`CAMPUS`, `UNIT`, `FAMILY`, `DCG`, `SYSTEM`), `recipientScopeId` and `scopeCampusId` restrict administrative notices to the recipient's live assignment. The migration classifies historical rows conservatively: records whose scope cannot be proven become `SYSTEM` and are visible only to the Super Administrator. `recipientContext` separates `MEMBER` from `ADMIN`; `recipientScopeType` (`CAMPUS`, `UNIT`, `FAMILY`, `DCG`, `SYSTEM`), `recipientScopeId` and `scopeCampusId` restrict administrative notices to the recipient's live assignment. The migration classifies historical rows conservatively: records whose scope cannot be proven become `SYSTEM` and are visible only to the Super Administrator.
- `AdminAlert` — category, severity, message and acknowledgement.

## Attendance

- `AttendanceSession` — program session and campus, open/closed window, opener/closer. A partial unique index permits only one `OPEN` session per program; historical duplicates are closed by migration. Sessions may only be opened for `SCHEDULED` or `ONGOING` programs.
- `AttendanceQrToken` — one static token per session (`sessionId @unique`).
- `AttendanceRecord` — unique `(sessionId, userId)` prevents duplicates at the database.
- `AttendanceCheckInAttempt` — anti-fraud and diagnostics.
- `AttendanceCorrection` — before/after status, reason, actor, timestamp.

## Services and files

- `ServiceType`, `ServiceRequest`, `ServiceRequestStatusHistory` — external intake and review workflow.
- `StoredFile` — Cloudinary public ID/storage key, resource type, format, secure URL, owner/uploader, category, visibility.
- `FileAccessAudit` — private file access trail.
- `StorageUsageSnapshot` — provider usage monitoring (`capturedAt`, `acknowledgedAt`).

## Operations

- `Notification`, `NotificationPreference` (including `birthdayUpdates`).
- `EmailDeliveryRecord` — delivery status and retry history.
- `AuditLog` — append-only sensitive action trail. `actorType` distinguishes member (`USER`) from environment Super Administrator (`SYSTEM`); `actorLabel` preserves the environment identity when `actorId` is null.
- System-attributed operational records use nullable actor foreign keys: `Program.createdById`, `Announcement.createdById`, `AttendanceSession.openedById` and `AttendanceCorrection.actorId`. The environment Super Administrator is not a `User` row, so these fields stay null and the audit entry carries the identity.
- `SystemSetting`, `BackupRun`, `BackupRestoreTest`, `SystemIncident`, `AdminAlert`.

## Constraints

CUID identifiers, explicit foreign keys, unique constraints on memberships and attendance, indexes on campus/status/user/date filters, no polymorphic relations, UTC timestamps.
