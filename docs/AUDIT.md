# Repository audit — NIFES FUTMinna vs System Guide

## Executive hierarchy follow-up — 19 December 2026

| Area | Status | Evidence |
|---|---|---|
| Structured executive categories and assignment ledger | Implemented | `ExecutiveAssignment`, `ExecutiveCategory`, migration `20261219130000_executive_position_assignment` |
| Existing assignments preserved and backfilled | Implemented | Backfill inserts from `LeadershipAssignment`, `UnitMembership`, `FamilyHeadTerm` and `FamilyMembership`; no source rows are deleted |
| Main House, Unit, Forum combination policy | Implemented | `position.policy.ts`, `position-assignments.service.ts`, unit/policy tests |
| Server-side enforcement across all assignment paths | Implemented | Campus leadership, Unit Head, Unit Exco, Forum Head, Forum Exco and announcement-executive services call the same policy |
| Database concurrency and exclusivity guard | Implemented | Migration `20261219140000_executive_assignment_concurrency_guard`; per-user/per-position advisory locks, trigger checks and existing source-table unique indexes |
| Assistant Brothers/Sisters Cord | Implemented as designation-only | Tags and ledger rows, no `RoleAssignment`, no full Cord permissions; gender checks server-side |
| Member display | Implemented | Profile positions, directory, admin member page and position priority |
| Existing conflicts | Reported, not deleted | `npm run audit:positions` is read-only and exits non-zero when conflicts exist |
| Production migration | Pending deployment | The configured database has not yet applied the new migrations; run `prisma migrate deploy` before using the audit or assignment screens in production |

Audited: 5 December 2026 · Repository: `munachi-me/nifesfutminna`.
Method: full read of `src/`, `prisma/`, `tests/`, `docs/`, `.github/`, configuration files and environment usage.

The development prompt expected Next.js 16 and Prisma 7. The installed versions are **Next.js 15.5.29** and **Prisma 6.19.3**. The stack was preserved and configuration was written for the installed versions. No unnecessary downgrade was performed.

## A. Implemented correctly

| Area | Evidence |
|---|---|
| Next.js App Router, strict TypeScript, Tailwind 4, modular monolith | `tsconfig.json`, `src/app`, `src/modules`, `postcss.config.mjs` |
| Two campuses only, one shared database | `Campus`, `src/lib/db/client.ts`, `prisma/seed.ts` |
| Campus-scoped and resource-scoped authorization | `src/lib/rbac/authorize.ts`, `src/lib/rbac/permissions.ts` |
| Designations separate from permissions | `Tag`, `UserTag`, `src/lib/rbac/designations.ts` |
| Automatic general membership, required email verification before the portal, no administrator approval | `src/modules/registration/registration.service.ts`, `src/lib/auth/auth.ts`, `User.status` default `ACTIVE` |
| Unit and family applications with head approval | `membership.service.ts`, `UnitMembershipApplication`, `FamilyMembershipApplication` |
| Five forum families with separate campus groups | `FamilyIdentity`, `CampusFamily`, seed |
| Nine units per campus, TLH alias, Cord designations | `Unit`, `src/lib/rbac/designations.ts`, seed |
| Main House positions configurable per campus | `CampusLeadershipPosition`, seed |
| FYB Cord as dual designation of the 500L Family LC | `designationsForFamilyHead`, `leadership.service.ts` |
| Sister & Welfare Cord as one person with one combined designation | `designationsForPosition`, seed, migration `20261217100000_approved_designation_tags` |
| Approved flat tag catalogue with campus abbreviations | `src/lib/rbac/designations.ts`, `src/lib/rbac/tag-display.ts`, `prisma/seed.ts` |
| Public executive contact actions on leadership and campus cards | `src/components/members/ProfileCard.tsx`, `public-council.service.ts` |
| Fixed split authentication surface with internal form scrolling | `src/components/auth/AuthShell.tsx`, `globals.css` |
| Gender-restricted Brothers/Sisters access enforced server-side | `canReadMember`, `canManageMember`, `genderScope` |
| Static event QR, active window, duplicate prevention, audited corrections | `AttendanceSession`, `AttendanceQrToken`, `AttendanceRecord`, `attendance.service.ts` |
| Cloudinary storage behind a provider interface | `src/lib/storage/`, `src/modules/files/files.service.ts` |
| Private file streaming and access audit | `src/app/api/files/[fileId]/route.ts`, `file-access.rules.ts` |
| Gmail SMTP behind a provider interface | `src/modules/notifications/providers/gmail-smtp.provider.ts`, `email.service.ts` |
| Announcement audiences and publishing authority | `announcement.rules.ts`, `announcement.service.ts` |
| Service request intake and review workflow | `services.service.ts`, public request page, admin services page |
| Public, member and admin routes | `src/app/(public)`, `(member)`, `admin` |
| Committed migration and idempotent reference seed | `prisma/migrations/20261205000000_init`, `prisma/seed.ts` |
| Unit, RBAC, attendance, storage, announcement and notification tests | `tests/unit` |
| Typecheck, lint, tests and production build pass | verified locally |

## B. Partially implemented

| Area | Gap |
|---|---|
| Admin UI | Core management pages exist. Reporting/export depth and some bulk operations are limited. |
| Email delivery | Provider, delivery records and failure handling exist. A scheduled retry worker is not implemented; retries occur on the next service call. |
| Storage usage | `StorageUsageSnapshot` and monitoring code exist. A live Cloudinary usage read requires configured credentials and should be verified in deployment. |
| Cloudinary upload | Validation and adapter are tested. A real upload/delete round trip has not been run against the live cloud. |
| Playwright | Smoke specs exist but have not been run against a live deployment with seeded accounts. |
| 2FA and session hardening | Security settings surface exists; full production verification is still required. |
| Rate limiting | In-memory store only; replace with a shared store before multi-instance deployment. |
| Search and pagination | Member/program/announcement lists are functional but simple; large datasets need pagination. |

## C. Missing

| Item | Impact |
|---|---|
| Production Netlify deployment and live smoke test | Deployment readiness is verified locally, not on Netlify. |
| Gmail App Password and a real send test | Email cannot be proven until the account configuration is supplied. |
| Domain DNS access | The public/app host split cannot be finalised. |
| Automated restore test | A backup is not proven until a restore succeeds. |
| Owner-confirmed retention periods | Required before storing long-term personal records at scale. |

## D. Incorrect or conflicting with the System Guide — corrected

| Conflict found | Correction |
|---|---|
| Central/zonal executive models, roles and program scopes | Removed. Only SYSTEM, CAMPUS, UNIT, FAMILY and DCG scopes remain. |
| Student verification queue and follow-up secretary authority | Removed. General membership is automatic and no verification gate exists. |
| Separate FYB Cord appointment | Replaced with a dual designation on the 500L Family LC. |
| Sister & Welfare Cord split or unrestricted | One person with one combined `SISTER_WELFARE_CORD` tag, gender-restricted permissions. |
| `UNIT_EXEC`/`FAMILY_EXEC` roles with access | Removed. Only Unit Head and Family LC have scoped access. |
| Generic `Campus Exco`, `Level Cord`, `Sisters Cord` and `Welfare Cord` tags | Removed by migration. Unit Heads use Unit Cord; Family LCs use Family LC; Sister & Welfare is one combined tag. |
| Public leadership cards without contact actions | Added call, WhatsApp and email actions, conditional on valid stored values. |
| Google Drive storage | Removed; Cloudinary adapter and provider interface added. |
| Resend/SMTP2GO email | Removed; Gmail SMTP provider added. Resend dependency uninstalled. |
| Universal 1 MB upload cap | Not present; limits are configurable per type and PDFs may be larger. |
| Rotating QR codes | Not present; one static token per session is retained. |
| Cardinal Programs as enum/dropdown | Not present; free-text titles and a reference list only. |
| Route conflict between public and member programs/announcements | Member pages moved to `/dashboard/programs` and `/dashboard/announcements`. |
| Member list filter could overwrite visibility with a search `OR` | Rewritten as an `AND` of visibility, search and resource filters. |

## E. Needs testing or live verification

Automatic membership · unit/family approval · campus isolation · Unit Head and Family LC scope · Brothers/Sister & Welfare gender restrictions · general administrator limits · approved Main House tags · FYB dual designation · Sister & Welfare combined designation · public contact actions · auth form scrolling · Cloudinary upload/delete/private access · Gmail send and failure handling · announcement audiences · static QR and duplicate prevention · service request workflow · Playwright journeys on a live deploy.

Unit tests cover the access rules and pure workflows. The membership flow was also exercised against PostgreSQL with temporary records, then cleaned up.

## F. Decisions requiring the project owner

1. Final upload limits. Defaults: images 5 MB, PDF 25 MB, other documents 15 MB.
2. Who advances forum levels each session, and when.
3. Retention periods for attendance, audit and service records.
4. Whether device binding or additional attendance anti-sharing controls are required.
5. Whether DCG administration is in the first public release.
6. Final brand colours and typography.
7. Production domain/DNS access and the exact public/app host split.
8. Any future student verification process. None is implemented today.

## G. December 2026 improvement pass

This pass audited the Super Administrator portal, both campus admin portals, the member portal, KPI calculations, attendance workflows and notifications. It reused the existing modules and did not introduce a second notification, attendance or KPI system.

| Finding | Resolution |
|---|---|
| KPI totals double-counted the same campus because legacy campus copies existed in both databases | Resolved by the single-database consolidation. `src/lib/db/campus-owner.ts` now resolves each campus from the shared database and filters by `campusId`; notification/alert/email counts use distinct IDs. |
| Global forum and unit pages merged records without a campus filter | `/super-admin/families` and `/super-admin/units` have All campuses / GK / Bosso tabs. All-campus mode filters the shared database by campus; same-name records remain distinct. Archived records are excluded from active KPIs. |
| KPI cards and list totals used different queries | List totals now come from the same owner-scoped `where` as the rows. Forum and unit member counts count active memberships only. |
| Campus workspace navigation marked **Overview** active on nested campus pages | `canonicalNavPath()` no longer rewrites `/admin/campuses/*` or `/super-admin/campuses/*` to the workspace root, so the campus navigation item owns the active state. |
| Member and administrative notifications shared one undifferentiated inbox | Added `Notification.recipientContext`, `recipientScopeType`, `recipientScopeId` and `scopeCampusId`. The inbox now has Member/Admin tabs, All/Unread/Read filters, per-record read toggles, category-scoped mark-all and unread counts. Admin queries are restricted by live campus/unit/family/DCG assignments on the server. |
| Historical admin notifications had no scope metadata | Migrations classify rows conservatively. Records whose scope cannot be proven become `SYSTEM` and are visible only to the Super Administrator. Member-facing decisions such as "Unit application approved" remain `MEMBER`. |
| Attendance sessions could be opened for cancelled/postponed programs and multiple sessions could be open for one program | `openSession`, `reopenSession`, QR check-in and manual marking now require a `SCHEDULED` or `ONGOING` program. A partial unique index enforces one `OPEN` session per program; the migration closes historical duplicates. |
| Attendance KPI excluded an open session whose window had already ended | KPI sessions now include closed sessions and open sessions whose `windowEnd` has passed. |
| Attendance exports ignored the selected program filter | Export dataset filtering now applies program, session, date and scope filters before rows are read. |

Verification for this pass: `npm run typecheck`, `npm run lint`, `npm test`, full PostgreSQL integration suite (103 tests) and `npm run build` passed. Playwright admin authentication/content specs passed after the navigation and global-tab assertions were updated. The remaining decisions in section F are unchanged.


## H. December 2026 prayer access and route standardisation pass

| Finding | Resolution |
|---|---|
| Prayer-request management was limited to the Prayer Unit Head and Super Administrator | Added `prayer:manage` to the President, Vice President and General Secretary campus role templates, and to the Unit Head template at unit scope. AGS remains excluded. `getPrayerAccess()` checks campus scope and the Prayer Unit scope, so only the Prayer Cord among Unit Heads passes. The migration backfills existing role assignments; both campuses now share one database. |
| Campus services links could resolve to a missing route | The admin campus workspace used singular `/admin/campus/*` while the catch-all did not map services. The workspace is now `/admin/campuses/[campusKey]/*`; the catch-all maps services, prayer requests, reports, settings, training, audit, notifications, forum promotion, account deletion and DCG pages to their existing components. |
| `/campus/GK/services?updated=1` returned 404 | Middleware now redirects legacy singular campus paths to the canonical plural workspace and preserves the query string. `/campus/GK/services?updated=1` becomes `/admin/campuses/gk/services?updated=1`, where the services page renders the success state. |
| Campus URL naming mixed singular/plural and uppercase keys | Canonical structures are `/campuses/[campusKey]`, `/admin/campuses/[campusKey]` and `/super-admin/campuses/[campusKey]`; campus keys are lowercased by middleware. Legacy paths are permanent redirects documented in `docs/ROUTES.md`. |
| Public and Super Admin campus routes could be confused | Public campus pages remain under `/campuses`, while Super Administrator campus dashboards remain under `/super-admin/campuses`. Portal layouts and authentication boundaries are unchanged. |
| Forum promotion had an ambiguous `/admin/forums` path | Renamed to `/admin/forum-promotion` (and the Super Administrator equivalent), with permanent redirects from `/admin/forums`, `/admin/cohorts` and the campus `forums` paths. `/admin/families` remains the family/forum record collection. |
| Duplicate public prayer pages | `/prayer` now permanently redirects to `/prayer-request`; public navigation points to the canonical path. |
| Campus navigation links stayed on global admin routes | Admin navigation now prefixes operation links with the active `/admin/campuses/[campusKey]` workspace. The services and prayer lists also filter by the workspace campus for the Super Administrator. |

Verification for this pass: `npm run typecheck`, `npm run lint`, unit tests, the prayer integration suite against PostgreSQL, `npm run build` and the affected Playwright admin specs. The remaining decisions in section F are unchanged.
