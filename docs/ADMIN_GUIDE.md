# Administrator Guide

- **Sign in** at app host → `/admin` (visible only to accounts with role assignments; every page re-checks permissions server-side).
- **Verification queue** (`/admin/verification`): shows PENDING cases scoped to your authorized campuses. Follow-up Secretaries/Presidents/Gen Secs see own campus; central executives see both. Rejected students can resubmit (auto-flagged at the 3rd attempt) and appeal.
- **Members** (`/admin/members`): scoped list with status badges (pending/verified/rejected/suspended/graduated/deactivated).
- **Programs/Announcements**: creation and audience targeting are permission-scoped (unit head → own unit; campus roles → own campus; DCG announcements stay general to DCG).
- **Attendance**: officers open a session (one static QR for the whole window), close it explicitly; manual marking is the fallback; corrections need `attendance:correct` and always record before/after + reason.
- **Services**: external requests arrive from the public form; unit reviews, leadership approves, statuses are tracked with history.
- **Audit** (`/admin/audit`): read-only, append-only trail of every sensitive action.
- **System** (`/admin/system`): Super Admin only — backups, incidents, alerts, failed email deliveries.
- 2FA is mandatory for Super Admin, central executives, and campus administrators before admin use.
