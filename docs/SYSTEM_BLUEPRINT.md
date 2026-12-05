# System Blueprint (working copy)
Authoritative source: `NIFES_FUTMinna_System_Blueprint.pdf` v1.0 (discovery baseline, 3 December 2026), provided by the project owner.

Key confirmed decisions carried into this build:
- One integrated platform (public website + member portal + scoped administration), modular monolith, one repo, one database.
- Initial scope: FUTMinna GK + Bosso only. Greenfield: no legacy code or records.
- Next.js + TypeScript + Tailwind; PostgreSQL + Prisma (Prisma Postgres initially); Better Auth email/password (no mandatory email verification); Netlify hosting; Google Drive storage; Resend email; Sentry; GitHub Actions CI/backups; Vitest + Playwright.
- Domains: nifesfutminna.com.ng (public), app.nifesfutminna.com.ng (portal), admin under /admin.
- Pending student verification before member-only access; verification authority: Super Admin (system-wide), central executives (cross-campus), campus President/General Secretary/Follow-up Secretary (own campus).
- Families = stable cohort identities with separate campus-specific groups; level changes never alter family.
- Attendance: one static QR per session (no rotation), window validity, duplicate rejection, manual fallback, audited corrections. Geolocation NOT approved.
- 2FA mandatory for Super Admin, central executives, campus administrators. Member sessions 30d inactivity, admin 12h.
- Open decisions that must NOT be invented are tracked in DECISIONS.md.
