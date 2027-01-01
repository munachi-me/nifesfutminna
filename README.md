# NIFES FUTMinna Digital Ecosystem

Public website, member portal and scoped administration for the NIFES FUTMinna fellowship across two campuses: **Gidan Kwano (GK)** and **Bosso**. DCG currently operates at GK only. The application is one Next.js modular monolith backed by **one PostgreSQL database shared by both campuses**. A member has one identity and one login; campus is an attribute of the member, not a separate account. Programs may run once across both campuses with a session per campus, and attendance is bound to the session a member checks into.

The System Guide supplied by the project owner is the source of truth. See `docs/SYSTEM_BLUEPRINT.md`, `docs/ROLES_AND_PERMISSIONS.md`, `docs/ROUTES.md` and `docs/AUDIT.md`.

## Stack

Next.js 15 (App Router) · TypeScript (strict) · Tailwind CSS 4 · PostgreSQL + Prisma 6 · Better Auth (email/password) · Cloudinary · Gmail SMTP via Nodemailer · Vercel · Expo SDK 58 (Android/iOS) · PWA + Web Push · Vitest · Playwright.

## Quick start

```bash
npm install
cp .env.example .env.local        # fill in real values; never commit .env.local
npx prisma generate
npx prisma migrate deploy         # apply the single-database migration history
npm run db:seed                   # idempotent reference data for GK and Bosso
npm run dev                       # http://localhost:3000
```

The seed is idempotent and never creates fake members. It creates both campus rows, their units, forums, positions and service types plus the shared permission, role and tag catalog.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js development, production build and production server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint with `next/core-web-vitals` and TypeScript rules |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright smoke, auth, theme and responsive tests |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:generate` | Prisma workflows |
| `npx tsc --noEmit -p apps/mobile/tsconfig.json` | Type check the Expo app |
| `cd apps/mobile && npx expo start` | Run the Android/iOS app in Expo Go |
| `cd apps/mobile && npm run start:dev-client` | Run the app against a development build |
| `cd apps/mobile && npm run build:android:preview` | Build an installable Android preview APK with EAS |

## Structure

- `src/app/(public)` — public site: home, about, programs, campuses, live leadership, fellowship, gallery, announcements, services, contact, privacy and terms. Editorial content lives in `src/content/site.ts`; see `docs/PUBLIC_WEBSITE.md`.
- `src/app/(auth)` — login, registration, password reset.
- `src/app/(member)` — authenticated member area: overview, memberships, programs, announcements, attendance, notifications, birthdays, public profile and account settings. Member programs, announcements and birthdays live at `/dashboard/programs`, `/dashboard/announcements` and `/dashboard/birthdays` to avoid conflicting with the public pages.
- `src/components/dashboard` — shared member/admin shell, theme toggle and icon set. The authenticated UI supports light/dark themes; see `docs/UI_AND_THEMING.md`.
- `src/app/admin` — administrator login plus the protected unified administration area, scoped by permissions rather than route hiding: campus, members, deleted accounts, applications, units, families, leadership, DCG, programs, announcements, attendance, services, reports, audit, settings and system.
- `src/modules/reports` — server-side dataset builders and real CSV, Excel and PDF renderers. Every export reuses the same scope checks as the corresponding admin page and writes an audit event.
- `src/modules/files/asset-cleanup.service.ts` — durable Cloudinary deletion jobs, retry backoff, account-deletion asset selection and orphan detection.
- `src/app/api` — Better Auth, health, static QR check-in, private file delivery, service intake, cron and system alert endpoints.
- `src/app/api/mobile/v1` — bearer-authenticated JSON API for the Expo app. It reuses the same services and permission checks as the web app.
- `apps/mobile` — Expo Router app for Android and iOS with SecureStore, Expo Push and QR attendance scanning. See `docs/MULTI_PLATFORM.md` and `docs/MOBILE_EXPO_EAS.md`.
- `packages/contracts` — shared TypeScript DTOs used by the web API and mobile app.
- `src/lib/rbac` — permissions, designations and the server-side authorization core.
- `src/lib/storage` + `src/modules/files` — provider-independent storage interface, Cloudinary adapter and file metadata.
- `src/modules` — membership, forum promotion, programs, announcements, attendance, birthdays, DCG, service requests, members, registration, leadership, notifications, reports and audit services.
- `src/lib/content` + `src/components/content` — sanitized rich-text storage, rendering and the announcement/program composer.
- `prisma/schema.prisma` — data model; `prisma/migrations` — committed migration history.

## Platform management, publishing and reporting

- `/super-admin/system` is the Super Administrator control centre. It links to scoped role and access review, files, email delivery, notification history, cleanup and health, deleted accounts, reports and maintenance.
- Programs are operational records. A program can optionally create one linked announcement; the announcement keeps its own publication status while the program keeps its schedule and attendance.
- Announcements and programs accept free-text titles and sanitized rich text. `sanitize-html` uses an explicit allow-list; untrusted legacy rows are sanitized again at render time.
- Attachments are validated by MIME type and size, compressed by Cloudinary delivery transformations and stored as `StoredFile` metadata. Audio and video are rejected.
- Attendance sessions can be closed or reopened by an authorised administrator. Reopening and closing are audited. The QR token remains static for the whole session.
- Account deletion approves in three steps: queue personal assets, anonymise the account, then process Cloudinary deletion jobs. Organisational attachments and scoped documents are retained. Email delivery payloads and audit samples are scrubbed of personal identifiers.
- Reports export CSV, XLSX and PDF with real generated files, formula-injection neutralisation, masked or permission-gated contact data and a maximum row guard.
- See `docs/REPORTING_AND_EXPORTS.md` and `docs/PLATFORM_MANAGEMENT.md` for operational details.

## Multi-platform delivery

- The member experience is available on desktop web, installable mobile web/PWA, Android and iOS.
- Native clients authenticate with a Better Auth bearer token and call `/api/mobile/v1`; there is no second identity or permission model.
- Push delivery is provider-independent: Expo Push for native devices, standards-based Web Push for browsers, with email fallback.
- The public `/download` page explains installation. Public "Join us" links lead there; registration remains available from the page.
- See `docs/MULTI_PLATFORM.md` for API routes, auth flow, build steps and push setup.

## Product rules that must not regress

- Registration creates an unverified account with a case-insensitive username and email. The member portal stays gated until the email code is accepted and the onboarding profile is complete. No administrator approval is required. Unit and forum memberships still require the relevant head's approval.
- A designation/tag is identification only. It never grants permission. Permissions come from role assignments with a scope.
- Administrators are members. There is no separate administrator account. A member signs in at `/admin/login` with their existing email or username and password, then selects an active position.
- Only President, Vice President, General Secretary and AGS receive general campus administration. Prayer-request management is additionally limited to President, Vice President, General Secretary, the campus Prayer Cord and the Super Administrator. Only President, Vice President or Super Administrator may grant or revoke administrative positions.
- The Super Administrator uses `SAU`/`SAP` at `/super-admin/login`; all Super Administrator surfaces live under `/super-admin`. It is an environment identity, not a database user, and cannot be granted to a member.
- The selected admin position is revalidated on every admin request. Removing the assignment removes the admin context.
- Unit Heads administer only their unit; Family LCs administer only their family. They may appoint announcement-only executives for their own unit/family. Other unit/family executives keep an official position and designation but get no administrative access.
- Leadership classification is derived from the appointment record, not from profile tags: Unit Heads are Main House members with a Unit Cord tag, every Family LC carries `FAMILY_HEAD`, and the 500L Family LC additionally carries `FYB_CORD`. Official positions such as Prayer Cord, Music Director or a family executive title are shown separately from these classifications.
- Brothers Cord is restricted to brothers' records; Sister & Welfare Cord to sisters' records. Enforcement is server-side.
- The FYB Cord is the 500L Family LC, represented as a dual designation on one person. It is never a separate appointment.
- The Sister & Welfare Cord is one person with one combined designation.
- The approved tag catalogue is flat: President, Vice President, General Secretary, Asst General Secretary, Financial Secretary, Treasurer, Sister & Welfare Cord, Brothers Cord, FYB Cord, Unit Cord, Family LC, Unit Exco and Family Exco. Campus-scoped tags append `GK` or `BOSSO`. Retired `Campus Exco`, `Level Cord`, `Sisters Cord` and `Welfare Cord` tags are removed by migration.
- No central, sub-zonal or zonal structures exist.
- Attendance uses one static, event-bound QR code per session. Duplicate check-ins are prevented in the database, and only one session may be open per program. Sessions cannot be opened for draft, cancelled or postponed programs. The attendance follow-up page ranks non-attendees by consecutive absences.
- Member notifications and administrative notifications share one inbox but are separated into **Member** and **Admin** categories. Admin notifications are additionally scoped to the recipient's live campus, unit, family or DCG assignment, so a Unit Head never sees another unit's administrative notices.
- Super Administrator forums and units use an **All campuses** tab. Campus-scoped tabs filter the shared database by campus, and the same forum name in GK and Bosso remains two campus records rather than one merged record.
- Program reminders are idempotent and run from the maintenance cron at the 24-hour and 2-hour windows. Members can download `.ics` calendar entries.
- Forum promotion is preview-first, requires `PROMOTE FORUM`, and advances the forum record itself with its members. The forum keeps its identity, head and membership history. Each campus advances independently, and a new 100L Freshers forum is created when a campus has no 100L forum left. The preview token is revalidated inside the transaction, so a forum that changed after preview is rejected instead of silently moved from a substituted level.
- Training completions issue verifiable certificate codes with member PDF downloads and a public verification page.
- Programs and announcements use free-text titles. Cardinal Programs are reference data only.
- The public `/leadership` page and campus council sections are generated from live records, separate GK and Bosso with campus tabs, and render compact person cards. Each card exposes call, WhatsApp and email actions only when the stored contact value can produce a valid link; the phone number is not printed as visible text.
- The member directory supports position-based discovery by name, official position, leadership classification, unit, family and level. Campus-specific searches filter the shared database by campus; all-campus searches return both campuses without merging campus identities.
- Directory surfaces are list-first. Members, forums, units, applications, leadership and attendance use one record per row with compact row action menus; the former grid views are removed. Pending unit applications, forum applications and membership exit requests support inline single decisions and campus-qualified bulk decisions without leaving the filtered list.
- Birthdays store day and month only, never a birth year. Registration asks for a birthday, members can update it and choose whether other members see it, and `/dashboard/birthdays` shows today, this week, same-day and monthly birthdays inside the member's campus. Dashboard birthday cards use the shared compact member-card style.
- On a member's birthday (Africa/Lagos) the member dashboard shows a responsive blue-and-gold celebration banner and the platform generates a deterministic 1080 × 1350 portrait flyer from the official clean monthly artwork with Sharp, opentype.js and bundled fonts. A profile photograph is required; the date uses `DD•MM` with no year. Flyers are stored as high-quality PNGs through Cloudinary, expire at the next Nigerian midnight, and can be published to the public `/birthdays` page and `/birthdays/[occurrenceId]`. Each birthday uses its own month's template when configured; otherwise it uses the nearest preceding configured month, wrapping across the calendar, so a missing month never blocks generation while any template exists. Public publication is a separate member opt-in (`birthdayPublic`, on by default); contact details, birth year, matric number and attendance are never included. Members see a once-per-birthday popup and greeting in the member dashboard. Birthday cards grow with their content instead of forcing a 16:9 frame, and today's celebrants can receive notes from other members. `/dashboard/birthday-notes` separates the private Received inbox from Today's Notes; authors choose public, hidden-name or anonymous visibility. Notes, their notifications and generated flyers expire at the next Nigerian midnight, with access checks applied before physical cleanup. `/admin/birthdays` and `/super-admin/birthdays` provide scoped generation, regeneration, publication, exclusion and template management under the `birthdays:manage` permission, while still obeying campus, unit, forum and gender member-read scope. Birthday notifications are idempotent through a per-recipient `dedupeKey`; community notices omit members who hid their birthday, while the celebrant still receives a private greeting.
- Cloudinary credentials and SMTP credentials are server-only. Private files are streamed through an authorized route; executive portraits use a leadership-scoped public route.
- Authentication pages use the public warm palette and a fixed image panel. The page itself does not scroll; only the form column scrolls, so the multi-step onboarding form remains usable on small screens and with the on-screen keyboard.
- PDFs may be larger than 1 MB; limits are configurable and audio/video uploads are rejected.

## Documentation

`docs/SYSTEM_BLUEPRINT.md` · `docs/ROUTES.md` · `docs/ARCHITECTURE.md` · `docs/UI_AND_THEMING.md` · `docs/DATA_MODEL.md` · `docs/ROLES_AND_PERMISSIONS.md` · `docs/ENVIRONMENT_VARIABLES.md` · `docs/FILE_STORAGE.md` · `docs/EMAIL_NOTIFICATIONS.md` · `docs/BULK_CLEANUP.md` · `docs/DEPLOYMENT.md` · `docs/TESTING.md` · `docs/SECURITY_AND_PRIVACY.md` · `docs/PUBLIC_WEBSITE.md` · `docs/AUDIT.md` · `docs/DECISIONS.md`.

## Single database architecture

- `DATABASE_URL_POOLED` is the normal application connection for serverless poolers. `DATABASE_URL` is the direct connection used by Prisma migrations, seeds and `pg_dump`.
- `src/lib/db/client.ts` exports one `prisma` client. There are no `gkPrisma`, `bossoPrisma`, `getCampusPrisma()` or `allCampusPrismas()` clients.
- Campus identity lives on records (`Campus`, `User.campusId`, `Unit.campusId`, `CampusFamily.campusId`, `ProgramSession.campusId`, `AttendanceSession.campusId`). It is never encoded in a second connection.
- `src/lib/db/campus-context.ts` still resolves the active campus for workspace routing and cookie continuity, but it no longer selects a database.
- Better Auth uses one user table and one session store. Login accepts either the case-insensitive username or email and resolves the member's campus from the shared user record. Registration, password reset and onboarding all update the same account.
- `src/lib/db/cross-campus.ts` helpers are compatibility shims that run once against `prisma`.
- Cross-campus references use database IDs from the same database. No ID is assumed to exist in a second database.

## Deployment

Vercel runs `npm run vercel-build` (which delegates to `npm run build`) and deploys the Next.js app. Set production environment variables in Vercel, keep `BETTER_AUTH_URL` on the production HTTPS origin, and use the direct `DATABASE_URL` for migrations and the pooled `DATABASE_URL_POOLED` at runtime. See `docs/DEPLOYMENT.md`.

## Security notes

- Never commit `.env.local` or production credentials.
- Rotate any credential that has been shared in plaintext.
- Authorization is enforced in services, route handlers and server actions, not only by hiding UI.
- The audit log is append-only in application code.
