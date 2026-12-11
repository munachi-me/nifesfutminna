# NIFES FUTMinna Digital Ecosystem

Public website, member portal and scoped administration for the NIFES FUTMinna fellowship across two campuses: **Gidan Kwano (GK)** and **Bosso**. DCG currently operates at GK only. The application is one Next.js modular monolith backed by two isolated PostgreSQL databases, one for GK and one for Bosso. The public site and Super Administrator system workspace aggregate read-only/public data across both; campus administration and member sessions are bound to the active campus database.

The System Guide supplied by the project owner is the source of truth. See `docs/SYSTEM_BLUEPRINT.md`, `docs/ROLES_AND_PERMISSIONS.md`, `docs/ROUTES.md` and `docs/AUDIT.md`.

## Stack

Next.js 15 (App Router) · TypeScript (strict) · Tailwind CSS 4 · PostgreSQL + Prisma 6 · Better Auth (email/password) · Cloudinary · Gmail SMTP via Nodemailer · Netlify · Vitest · Playwright.

## Quick start

```bash
npm install
cp .env.example .env.local        # fill in real values; never commit .env.local
npx prisma generate
# Apply migrations to each campus database (set DATABASE_URL to the campus URL)
DATABASE_URL="$DATABASE_URL_POOLED_A" npx prisma migrate deploy
DATABASE_URL="$DATABASE_URL_POOLED_B" npx prisma migrate deploy
# Seed each campus with its own reference data
DATABASE_URL="$DATABASE_URL_POOLED_A" SEED_CAMPUS=GK npm run db:seed
DATABASE_URL="$DATABASE_URL_POOLED_B" SEED_CAMPUS=BOSSO npm run db:seed
npm run dev                       # http://localhost:3000
```

The seed is idempotent and never creates fake members. Each database contains only its own campus row, units, families, positions and service types; shared permission, role and tag catalogs are seeded into both.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js development, production build and production server |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint with `next/core-web-vitals` and TypeScript rules |
| `npm test` | Vitest unit tests |
| `npm run test:e2e` | Playwright smoke, auth, theme and responsive tests |
| `npm run db:migrate` / `db:deploy` / `db:seed` / `db:generate` | Prisma workflows |

## Structure

- `src/app/(public)` — public site: home, about, programs, campuses, live leadership, fellowship, gallery, announcements, services, contact, privacy and terms. Editorial content lives in `src/content/site.ts`; see `docs/PUBLIC_WEBSITE.md`.
- `src/app/(auth)` — login, registration, password reset.
- `src/app/(member)` — authenticated member area: overview, memberships, programs, announcements, attendance, notifications, birthdays, public profile and account settings. Member programs and announcements live at `/dashboard/programs` and `/dashboard/announcements` to avoid conflicting with the public pages.
- `src/components/dashboard` — shared member/admin shell, theme toggle and icon set. The authenticated UI supports light/dark themes; see `docs/UI_AND_THEMING.md`.
- `src/app/admin` — administrator login plus the protected unified administration area, scoped by permissions rather than route hiding: campus, members, deleted accounts, applications, units, families, leadership, DCG, programs, announcements, attendance, services, reports, audit, settings and system.
- `src/modules/reports` — server-side dataset builders and real CSV, Excel and PDF renderers. Every export reuses the same scope checks as the corresponding admin page and writes an audit event.
- `src/modules/files/asset-cleanup.service.ts` — durable Cloudinary deletion jobs, retry backoff, account-deletion asset selection and orphan detection.
- `src/app/api` — Better Auth, health, static QR check-in, private file delivery, service intake, cron and system alert endpoints.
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

## Product rules that must not regress

- General membership activates automatically after registration. New accounts must enter the single-use 6-digit code emailed after registration before the member dashboard opens. Verification emails contain no links. Accounts that existed before this rule was introduced are grandfathered. No administrator approval is required.
- A designation/tag is identification only. It never grants permission. Permissions come from role assignments with a scope.
- Administrators are members. There is no separate administrator account. A member signs in at `/admin/login` with their existing email and password, then selects an active position.
- Only President, Vice-President, General Secretary and AGS receive general campus administration. Prayer-request management is additionally limited to President, Vice-President, General Secretary, the campus Prayer Cord and the Super Administrator. Only President, Vice-President or Super Administrator may grant or revoke administrative positions.
- The Super Administrator uses `SAU`/`SAP` at `/super-admin/login`; all Super Administrator surfaces live under `/super-admin`. It is an environment identity, not a database user, and cannot be granted to a member.
- The selected admin position is revalidated on every admin request. Removing the assignment removes the admin context.
- Unit Heads administer only their unit; Forum Heads administer only their family. They may appoint announcement-only executives for their own unit/family. Other unit/family executives keep an official position and designation but get no administrative access.
- Leadership classification is derived from the appointment record, not from profile tags: Unit Heads are also Campus Excos, every Forum Head is a Level Cord, and the 500L Forum Head is additionally an FYB Cord and Campus Exco. Official positions such as Prayer Cord, Music Director, Assistant Prayer Cord or a family executive title are shown separately from these classifications.
- Brothers Cord is restricted to brothers' records; Sisters and Welfare Cord to sisters' records. Enforcement is server-side.
- The FYB Cord is the 500L Forum Head, represented as a dual designation on one person. It is never a separate appointment.
- The Sisters and Welfare Cord is one person with two designations.
- No central, sub-zonal or zonal structures exist.
- Attendance uses one static, event-bound QR code per session. Duplicate check-ins are prevented in the database, and only one session may be open per program. Sessions cannot be opened for draft, cancelled or postponed programs. The attendance follow-up page ranks non-attendees by consecutive absences.
- Member notifications and administrative notifications share one inbox but are separated into **Member** and **Admin** categories. Admin notifications are additionally scoped to the recipient's live campus, unit, family or DCG assignment, so a Unit Head never sees another unit's administrative notices.
- Super Administrator forums and units use an **All campuses** tab. Campus-scoped tabs query only the owning campus database, and the same forum name in GK and Bosso is counted as two records rather than merged.
- Program reminders are idempotent and run from the maintenance cron at the 24-hour and 2-hour windows. Members can download `.ics` calendar entries.
- Forum promotion is preview-first, requires `PROMOTE FORUM`, and advances the forum record itself with its members. The forum keeps its identity, head and membership history. Each campus advances independently, and a new 100L Freshers forum is created when a campus has no 100L forum left.
- Training completions issue verifiable certificate codes with member PDF downloads and a public verification page.
- Programs and announcements use free-text titles. Cardinal Programs are reference data only.
- The public `/leadership` page is generated from live campus council records, separates GK and Bosso with campus tabs, and renders compact person rows.
- The member directory supports position-based discovery by name, official position, leadership classification, unit, family and level. Campus-specific searches query only that campus database; all-campus searches merge both and warn if one campus is unavailable.
- Directory surfaces are list-first. Members, forums, units, applications, leadership and attendance use one record per row with compact row action menus; the former grid views are removed.
- Birthdays store day and month only, never a birth year. Registration asks for a birthday, members can update it and choose whether other members see it, and `/birthdays` shows today, this week, same-day and monthly birthdays inside the member's campus. Dashboard birthday cards use the shared compact member-card style. Administrative views at `/admin/birthdays` and `/super-admin/birthdays` obey the same campus, unit, forum and gender member-read scope. Birthday notifications are idempotent through a per-recipient `dedupeKey`; community notices omit members who hid their birthday, while the celebrant still receives a private greeting.
- Cloudinary credentials and SMTP credentials are server-only. Private files are streamed through an authorized route; executive portraits use a leadership-scoped public route.
- PDFs may be larger than 1 MB; limits are configurable and audio/video uploads are rejected.

## Documentation

`docs/SYSTEM_BLUEPRINT.md` · `docs/ROUTES.md` · `docs/ARCHITECTURE.md` · `docs/UI_AND_THEMING.md` · `docs/DATA_MODEL.md` · `docs/ROLES_AND_PERMISSIONS.md` · `docs/ENVIRONMENT_VARIABLES.md` · `docs/FILE_STORAGE.md` · `docs/EMAIL_NOTIFICATIONS.md` · `docs/BULK_CLEANUP.md` · `docs/DEPLOYMENT.md` · `docs/TESTING.md` · `docs/SECURITY_AND_PRIVACY.md` · `docs/PUBLIC_WEBSITE.md` · `docs/AUDIT.md` · `docs/DECISIONS.md`.

## Campus database split

- `DATABASE_URL_POOLED_A` is the GK database; `DATABASE_URL_POOLED_B` is the Bosso database.
- `src/lib/db/client.ts` exports `gkPrisma`, `bossoPrisma`, `getCampusPrisma()` and the request-scoped `prisma` compatibility client.
- `src/lib/db/campus-context.ts` resolves the active campus from an explicit `runWithCampus()` scope, the middleware route header, or the signed active-campus cookie. It never falls back to another campus.
- Middleware derives the campus from `/admin/campuses/[campus]`, `/super-admin/campuses/[campus]` and the legacy singular aliases, and from `?campus=` on auth routes. Public `/campuses/*` pages do not change the active campus cookie. Campus keys are lowercase in canonical URLs.
- Better Auth has a separate instance and session store per campus. Login, registration, verification and password reset resolve the owning campus before choosing the auth instance.
- Public queries and Super Administrator system pages use `src/lib/db/cross-campus.ts` helpers (`findManyAcross`, `findFirstAcross`, `countAcross`, `findCampusRowsAcross`) and merge results explicitly.
- Cross-campus IDs are never assumed to exist in both databases. Campus-scoped rows must be queried from their owning database.

## Deployment

Netlify runs `npm run build` and publishes `.next` through `@netlify/plugin-nextjs`. Set production environment variables in Netlify, keep `BETTER_AUTH_URL` on the production HTTPS origin, and run `prisma migrate deploy` against each campus database before releasing. See `docs/DEPLOYMENT.md`.

## Security notes

- Never commit `.env.local` or production credentials.
- Rotate any credential that has been shared in plaintext.
- Authorization is enforced in services, route handlers and server actions, not only by hiding UI.
- The audit log is append-only in application code.
