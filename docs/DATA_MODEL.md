# Data Model
See `prisma/schema.prisma` (source of truth). Highlights:

- **Identity & access**: User (+ status enum), AuthAccount/AuthSession (Better Auth-shaped), Role, Permission, RolePermission, RoleAssignment (scope: SYSTEM | CAMPUS | CENTRAL | UNIT | FAMILY | DCG with explicit scope IDs), TwoFactorConfiguration, RecoveryCode, SecurityEvent, AccountStatusHistory.
- **Organization**: Campus, CentralLeadershipPosition + CampusLeadershipPosition (configurable titles) + LeadershipAssignment/Transition (effective dates), Unit/UnitMembership/UnitMembershipApplication, FamilyIdentity + CampusFamily (shared identity vs campus instance) + FamilyMembership/Application, DcgGroup/DcgMembership.
- **Verification**: StudentVerificationCase (+checklist, resubmission counter, flagged), VerificationDecision, VerificationAppeal, AcademicLevelChange, ProfileChangeHistory.
- **Programs/announcements**: Program (scope CENTRAL|CAMPUS|UNIT|FAMILY|DCG|ZONAL, recurrence, capacity, registration, visibility), ProgramVenue, ProgramRegistration, Announcement (audience enum, pinned, expiry, publication status).
- **Attendance**: AttendanceSession (window + status), AttendanceQrToken (ONE static token per session; unique), AttendanceRecord (unique sessionId+userId => duplicate prevention at DB level), AttendanceCorrection (before/after/reason/actor).
- **Services/files**: ServiceType, ServiceRequest (+status history), StoredFile (Drive ID + scope + visibility incl. QUARANTINED), FileAccessAudit.
- **Ops**: Notification, NotificationPreference, EmailDeliveryRecord, AuditLog (append-only), SystemSetting, BackupRun, BackupRestoreTest, SystemIncident, AdminAlert.

Data rules implemented: cuid IDs, explicit FKs, unique constraints ([sessionId,userId], [unitId,userId], [familyIdentityId,campusId], ...), indexes on campus/status/user/date filters, no polymorphic relations, no derived stored values, timestamps UTC with Africa/Lagos display noted as pending polish.
