# Phase 1 Repository Audit — against the System Guide

Audited: 5 December 2026 · Repository: `munachi-me/nifesfutminna` · Local: `/home/user/nifes-futminna`
Method: full inspection of `package.json`, installed versions (`npx next --version` → **15.5.29**, `npx prisma --version` → **6.19.3**), `prisma/schema.prisma`, all route handlers, services, env usage (`grep -r process.env`), and tests. Every finding below cites a file path. Note: the development prompt suggested the repo used Next.js 16 / Prisma 7 — **the actual installed versions are Next.js 15.5.29 and Prisma 6.19.3** (verified via `npx next --version` / `npx prisma --version`); no version upgrade was made.

## A. Already implemented correctly

| Item | Evidence |
|---|---|
| Next.js + TypeScript (strict) + Tailwind + Prisma + Better Auth + modular monolith | `package.json`, `tsconfig.json` (`strict: true`), `src/lib/*`, `src/modules/*` |
| Two campuses GK/Bosso in one DB, campus-scoped RBAC | `prisma/schema.prisma` (model `Campus`), `src/lib/rbac/authorize.ts` |
| Campus isolation enforced server-side (both directions), pending/suspended/graduated gates | `src/lib/rbac/authorize.ts`, `tests/unit/rbac.test.ts` (13 passing tests) |
| Registration without matric number, without email verification | `src/app/(auth)/register/page.tsx`, `src/lib/auth/auth.ts` |
| Unit head scoped to own unit; delegated exec granular grants; central cross-campus only per granted permissions | `src/lib/rbac/authorize.ts` `scopeMatches()`, `tests/unit/rbac.test.ts` |
| Family identity separate from campus-specific family groups; family never changes on level change | `prisma/schema.prisma` (`FamilyIdentity`/`CampusFamily`), `src/modules/membership/membership.rules.ts`, `tests/unit/verification.test.ts` |
| Static QR (one token per session, unique), duplicate prevention at DB level, window validation, manual marking, corrections with before/after/reason/actor, attendance audit | `prisma/schema.prisma` (`AttendanceQrToken`, `@@unique([sessionId, userId])`), `src/modules/attendance/*`, `tests/unit/attendance.test.ts` |
| No audio/video uploads; PDF >1 MB allowed; per-type configurable limits | `src/modules/files/files.service.ts` `FILE_LIMITS` |
| Private files streamed only after backend authorization; access audit | `src/app/api/files/[fileId]/route.ts`, `src/lib/files/file-access.rules.ts`, `tests/unit/file-access.test.ts` |
| Append-only audit log; no write/delete path in code | `src/modules/audit/audit.service.ts` |
| Members can join multiple units; applications transition only from PENDING | `src/modules/membership/membership.rules.ts` |
| Login rate limiting (progressive delay, no permanent lockout) | `src/lib/auth/rate-limit.ts`, `tests/unit/rate-limit.test.ts` |
| PWA manifest + conservative service worker (never caches member/admin/API) | `public/manifest.webmanifest`, `public/sw.js` |
| `.env.local` git-ignored; `.env.example` placeholder-only | `.gitignore`, `.env.example` |
| Netlify config + CI + nightly encrypted backup workflow | `netlify.toml`, `.github/workflows/ci.yml`, `.github/workflows/backup.yml` |

## B. Partially implemented

| Item | Gap | Evidence |
|---|---|---|
| File storage | Backend written for **Google Drive**; must move to **Cloudinary** behind a provider-independent interface | `src/lib/files/drive.service.ts`, `src/modules/files/files.service.ts` |
| Email | Backend written for **Resend**; must move to Gmail SMTP (Nodemailer) behind a provider-independent interface | `src/modules/notifications/email.ts` (uses `process.env.RESEND_API_KEY`) |
| Leadership | Generic leadership-position models exist but include **central** structures that must be removed; Main House Executive Council positions, tags, and gender-restricted cords not yet modeled | `prisma/schema.prisma` (`CentralLeadershipPosition`), `src/app/admin/leadership/page.tsx` |
| Program/announcement scopes | `CENTRAL`/`ZONAL` program scopes and `CENTRAL` role scope exist — must be removed per Guide §3/§10 | `prisma/schema.prisma` (`ProgramScope`, `RoleScopeType`), `src/lib/rbac/permissions.ts` |
| Families | Models correct but the current cohort configuration (Parah 200L, Rehoboth 300L, Glory 400L, Beacon 500L, 100L placeholder) is not seeded | `prisma/seed.ts` |
| Units | Model exists; the nine named units and their Cord designations are not seeded | `prisma/seed.ts` |
| Verification authority | Seeded roles (`CAMPUS_FOLLOWUP_SEC`) came from the older blueprint; the new Guide names President/VP/GS/AGS as the general campus administrators | `src/lib/rbac/permissions.ts` `DEFAULT_ROLE_PERMISSIONS` |

## C. Missing

| Item | Evidence (grep/read result) |
|---|---|
| Main House Executive Council model + configurable position list (President, VP, GS, AGS, Financial Secretary, Treasurer, Sisters & Welfare Cord, Brothers Cord, FYB Cord, all Unit Heads) | no `MainHouse` match in `prisma/schema.prisma` |
| Executive **tags** as a concept separate from permissions | no tag/designation model; roles carry permissions directly |
| FYB Cord as dual designation of the 500L Family Head | no FYB logic anywhere (grep "fyb" → no source hits) |
| Sisters & Welfare Cord one-person dual designation (Sisters + Welfare) | absent |
| Gender-based server-side access restrictions (Brothers Cord / Sisters & Welfare Cord) | `grep -rn gender src/lib src/modules` → no hits |
| Cloudinary integration (`CLOUDINARY_*` env unused) | `grep -rhn process.env` → only `RESEND_API_KEY`, `EMAIL_FROM`, `GOOGLE_DRIVE_*`, `CRON_SECRET`, `NODE_ENV` |
| Gmail SMTP integration (Nodemailer + App Password) | `src/modules/notifications/email.ts` calls `api.resend.com` |
| Announcement audience-permission check as testable server-side logic | `src/app/(member)/announcements/page.tsx` filters by audience in the query only; no shared rule module |
| Cardinal Programs reference data (non-restrictive) | absent (acceptable as reference info, not enum) |
| `/admin/campus/[campusKey]`, `/admin/units/[unitId]`, `/admin/families/[familyId]` scoped admin routes | only `/admin/*` flat pages exist |

## D. Incorrect or conflicting with the System Guide

| Conflict | Location | Correction |
|---|---|---|
| **Central executive structures** (role `CENTRAL_EXEC`, `RoleScopeType "CENTRAL"`, `CentralLeadershipPosition` model, `CENTRAL`/`ZONAL` program scopes, zonal role-conflict rule) | `src/lib/rbac/permissions.ts`, `prisma/schema.prisma`, `src/modules/programs/programs.service.ts`, `src/modules/membership/membership.rules.ts`, `src/app/admin/leadership/page.tsx`, `src/app/(member)/settings/security/page.tsx` | Remove central/sub-zonal/zonal entirely; replace with campus Main House Executive Council |
| **2FA-mandatory role list** names central executives | `src/app/(member)/settings/security/page.tsx` | Update to new administrator set (Super Admin + general campus administrators) |
| **Older blueprint role names** (Campus President/Gen Sec/Follow-up Sec as verification authority) | `src/lib/rbac/permissions.ts` | Map general campus administration to President/VP/GS/AGS only; verification authority decision → owner (see decisions) |
| **Google Drive** as storage provider | `src/lib/files/drive.service.ts` | Remove; replace with Cloudinary |
| **Resend** as email provider | `src/modules/notifications/email.ts`, `package.json` (`resend ^4.0.1`) | Remove; replace with Gmail SMTP (Nodemailer) |

**Spec traps checked and NOT present:** rotating QR codes (absent — static token only); universal 1 MB cap (absent — PDFs allowed 25 MB default); Cardinal Programs enum (absent); FYB Cord as a separate appointment (absent — it is missing entirely); tags conflated with permissions (partially — no tag system exists, so nothing to untangle yet); gender scoping client-side only (absent — no gender logic at all).

## E. Needs testing

- Cloudinary upload validation, signed private delivery, usage monitoring — new code.
- Gmail SMTP configuration and failure handling without sending real mail — new code.
- Announcement audience permissions incl. negative tests — new rule module.
- Gender restrictions (Brothers Cord / Sisters & Welfare Cord) — new logic.
- FYB Cord dual designation and Sisters & Welfare dual designation — new logic.
- Auto general membership on registration — needs a live Better Auth runtime (currently only modeled; `User.status` defaults to `PENDING_VERIFICATION` — see decisions: Guide §3 says general membership activates automatically, so the default status must change to `VERIFIED`).
- Full Playwright journeys on a live deploy; backup restore test.

## F. Requires an owner decision

1. **Default account status**: Guide §3 says general membership activates automatically on registration, while the earlier blueprint gated member features behind student verification. Proposed resolution implemented: `status` defaults to `VERIFIED` (general membership) while an optional *student verification* flag gates nothing by default — **confirm whether student verification still gates any feature at all.**
2. Who verifies student status now that Follow-up Secretary is not in the new Guide's administrator list?
3. Are Vice-President/AGS the only additional verification authorities, or none?
4. Exact DCG leadership permissions (Guide only says DCG is GK-based with groups/cells).
5. FYB Cord permissions: identification tag only, or any specific access?
6. Storage-usage monitoring thresholds and alert recipients.
7. Whether the 100L unnamed family should be created now as a placeholder group per campus (implemented: yes, flagged `isPlaceholder`).
