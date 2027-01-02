# Changelog

## Mobile theme, app identity and scoped admin parity — 2026-12-05

- Added a native light, dark and system theme with SecureStore persistence, theme-aware tab bar, status bar, navigation bar and all member, auth, onboarding, settings and admin screens.
- Added an in-app portal switcher for members with active scoped administrative positions. The member and admin portals share one session but keep separate navigation.
- Added native admin announcements, programs, attendance sessions, static QR sharing, manual marking, close/reopen controls and scoped member search.
- Added native private prayer requests, external service requests and certificate verification links.
- Replaced the Expo launcher assets with the official NIFES logo: iOS/store icon, Android adaptive foreground/background/monochrome, splash and favicon. Set `userInterfaceStyle` to `automatic` with light and dark splash variants.
- Added `/api/mobile/v1/admin/announcements`, `/admin/programs`, `/admin/attendance`, `/admin/members`, `/services/catalog` and `/certificates` endpoints. Every admin endpoint reuses the web service layer and server-side campus, unit, family, DCG and gender checks.
- Added unit coverage for mobile audience derivation and permission scopes, including negative checks for ordinary members and cross-campus audiences.
- Documented EAS authentication troubleshooting for the `bearer token is invalid` state and the mobile/web theme split.

## Responsive birthday cards, birthday notes and calendar-day expiry — 2026-12-28

- Removed the mandatory 16:9 birthday banner frame. The banner now grows with its text and photograph at every width; the E2E suite checks 320, 768 and 1280 px for width and document overflow.
- Added member birthday notes from today's birthday cards. Members choose public name, celebrant-only name, or anonymous visibility. The private Received inbox is celebrant-only; Today's Notes hides hidden-name and anonymous authors. Anonymous sender identity is retained only for server-side rate limiting and abuse handling and is never returned by projections.
- Added `BirthdayNote`, `Notification.expiresAt` and `Notification.birthdayNoteId` through migration `20261228120000_birthday_notes_calendar_expiry`, with database checks, indexes and a five-notes-per-sender/recipient/day cap enforced inside a serializable transaction. Optional idempotency keys prevent duplicate taps and retries.
- Replaced rolling 24-hour flyer retention with the next Nigerian midnight. Notes, their notifications and flyers now become inaccessible at 00:00 WAT even when cleanup is delayed; the maintenance cron removes the rows and Cloudinary assets afterwards. The public flyer path regenerates an expired flyer through the existing guarded workflow.
- Added a no-op compatibility migration for the production-only `20261226130000_birthday_flyer_retention` history entry, so `prisma migrate deploy` is clean on both production and fresh CI databases.
- Added unit, integration and Playwright coverage for timezone-independent midnight expiry, privacy projections, cross-campus notes, duplicate prevention, rate limits, celebrant-only detail access, note cleanup and responsive banner behaviour.

## Birthday template fallback — 2026-12-28

- Birthday flyers now select the exact month's template when registered, otherwise the nearest preceding configured month, wrapping from January to December. A missing monthly template no longer blocks generation while any template exists.
- The selected template supplies its complete background, reference measurements, photo opening, text positions, fonts, colours and layout; the celebrant's actual day, month, name, family, message and photograph are unchanged.
- Template availability in the member UI now means that at least one template exists. `TEMPLATE_UNAVAILABLE` is reserved for an empty registry.
- The selected template ID, `configVersion` and month are included in the flyer cache identity, so adding a closer monthly template invalidates the previous fallback flyer.
- Added selection tests for exact months, previous-month fallback, multiple templates, wraparound, single-template registries, empty registries, invalid months, order independence, cache invalidation and fallback rendering geometry, plus integration coverage for automatic and manual February generation with only January configured.

## Sharp-only birthday flyer generator — 2026-12-28

- Replaced the birthday flyer renderer with a deterministic Sharp + opentype.js pipeline that uses the official clean January artwork as the only background and the reference artwork only for calibration.
- The flyer now draws only `DD•MM`, the required profile photograph, the full name, `<FAMILY> FAMILY`, and the birthday message. The NIFES logo, white background, ribbons, gold frame, heading, rounded rectangle and permanent tagline remain untouched.
- Template selection initially used the exact birthday month only; superseded the same day by the nearest-previous fallback entry above.
- Bundled Barlow Condensed SemiBold (SIL OFL) as the licensed display stand-in for Fixture Condensed; Poppins Bold and Regular remain for the family name and message.
- Flyers are generated as high-quality PNGs, retained for exactly 24 hours, deleted from Cloudinary before their database records are cleared, and retried safely when deletion fails.
- Added a required-photo guard, chroma-green fringe cleanup, long-name wrapping, long-message fitting, private-flyer storage for opted-out members, and PNG/JPG download handling.
- Updated the birthday dashboard, admin message editor, README, architecture, testing and flyer operations documentation. Added regression coverage for template selection, photo framing, zero residual green, tagline preservation and 24-hour expiry.
- Resolved the Vercel `P3009` failure caused by a duplicate `birthday_flyer_retention` migration: verified the production schema already contained the column, index and backfill, marked the migration applied, and confirmed `prisma migrate deploy` is clean.

## Forum movement, inline decisions, duplicate guards and auth gutters — 2026-12-23

- Added forum demotion beside promotion under one “Forum movement” workspace. Both directions preview in place, keep the same forum identity and Family Head, and record before/after audit entries.
- Guarded forum transfers inside the transaction so a repeated or concurrent submission cannot apply the same level change twice.
- Replaced the applications page's inline decision markup with the shared `ApplicationDecisionMenu`, which records approve/reject decisions through server actions without navigating away.
- Removed campus loops around system-wide records (audit, email, alerts and access review) that duplicated rows or inflated counts in Super Administrator views.
- Made role grants idempotent and made email retry claim a failed record atomically, so concurrent requests cannot create duplicate assignments or send twice.
- Fixed authentication gutters by reserving the scrollbar on both edges and adding mobile safe-area footer spacing; public page sections continue to use the shared padded container.
- Added regression coverage for forum demotion, duplicate role grants, concurrent email retries, campus-scope helpers and in-place forum previews.

## Production migration guard and schema repair — 2026-12-23

- Confirmed the production `P2022` failures on `Unit` and `CampusFamily`: migrations `20261219130000_executive_position_assignment` and `20261219140000_executive_assignment_concurrency_guard` had not been applied.
- Applied both pending additive migrations to the production database. `prisma migrate status` now reports the schema is up to date.
- Added a `prebuild` migration hook so both `npm run build` and `npm run vercel-build` apply `prisma migrate deploy` on production. Preview deployments skip migrations and never touch the production database.
- Documented the Vercel migration flow in `docs/DEPLOYMENT.md`.

## Dashboard diagnostics, birthday bulk actions and admin deletion UX — 2026-12-23

- Moved the member dashboard data load into `getMemberDashboardData` and added Prisma diagnostics that log the operation, error code, metadata and actor context before rethrowing. Transient pool and write-conflict failures (`P2024`, `P2034`) are retried once.
- Replaced the birthday flyer table's inline buttons with the shared row action menu. Flyer preview/download, generate/regenerate, public visibility and exclude/restore actions stay available per member.
- Added birthday bulk selection with generate, publish, hide, exclude and restore actions. The server rechecks each member's campus scope and reports changed and failed counts.
- Added selection and bulk deletion to the Super Administrator role assignment and access review pages. Per-row and bulk deletion now use the shared compact confirmation dialog, with one Delete action and no review-reason field.
- Admin deletion still ends only the role assignment. The member account and historical records are kept. A stale or duplicate deletion returns `ALREADY_REVOKED` instead of writing again.
- Added regression coverage for the dashboard data load, transient Prisma retry behaviour, and duplicate admin assignment deletion.

## Birthday banner, flyer redesign and downloads — 2026-12-23

- Rebuilt the birthday experience as a premium NIFES blue-and-gold celebration: a responsive 16:9 dashboard banner with the member photo, configurable message, chapter identifier, approved designation, and View Flyer / Download Flyer actions.
- Added a focused flyer preview dialog with loading/error states, PNG and JPG downloads, optional native sharing, keyboard dismissal and responsive bottom-sheet behaviour on mobile.
- Flyers now render at 1080 × 1350 in the NIFES blue-and-gold palette, include the chapter identifier and approved designation, and can be downloaded as PNG or JPG. Template settings add a configurable chapter field and restrict the accent to the approved celebration palette.

## Executive position hierarchy and assignment ledger — 2026-12-19

- Added `ExecutiveAssignment` and `ExecutiveCategory` through migration `20261219130000_executive_position_assignment`, with backfill from campus leadership, unit memberships, family head terms and family executives.
- Classified Main House, Unit Head, Unit Exco, Forum Head, Forum Exco and Assistant Brothers/Sisters Cord positions. The FYB Cord remains the same 500L Forum Head and is not a separate appointment.
- Added one shared server policy for position combinations: one Main House campus office, no Main House plus Unit position, one Unit position, one Forum Head, Forum positions combinable with Main House/Unit, and Assistant Cords as designation-only positions.
- Added a PostgreSQL trigger that enforces the same rules, serializes concurrent assignments, rejects gender-ineligible Assistant Cords and prevents a second holder of an exclusive position. Migration `20261219140000_executive_assignment_concurrency_guard` replaces the initial trigger with the concurrency guard.
- Added `assignAssistantCord`, `removeAssistantCord`, `endExecutiveAssignment` and `listActiveAssistantCordAssignments`. Assistant Cords receive tags but no `RoleAssignment` and no full Cord data access.
- Routed campus, unit, family and announcement-executive assignment paths through the policy. Suspensions, removals and membership exits now end the ledger row and the corresponding head/executive records.
- Member profiles, directory resolution, admin member pages, campus councils, units and families display the new categories and Assistant Cord tags in priority order.
- Added `npm run audit:positions`, a read-only conflict audit for existing data. It reports conflicts and missing ledger rows without deleting history.
- Added pure policy tests and integration coverage for Main House exclusivity, Main House/Unit conflicts, Unit and Forum combinations, Forum Head exclusivity, Assistant Cord gender rules, Assistant Cord permission isolation, campus scope, ended history and concurrent Assistant Cord assignment.

## Birthday celebrations, public flyers and admin flyer management — 2026-12-19

- Added annual `BirthdayOccurrence` records, `BirthdayTemplate` versions and a separate `birthdayPublic` member opt-in through migration `20261219120000_birthday_celebration_system`.
- Added a Sharp flyer renderer with embedded DejaVu font subsets, producing 1080 × 1350 JPGs without host-font dependencies. Generated flyers use the existing Cloudinary storage module and are audited.
- Added a once-per-birthday member popup and dashboard greeting. Popup acknowledgement is stored on the occurrence so it survives refreshes, logout and multiple devices.
- Added public `/birthdays` and `/birthdays/[occurrenceId]` pages plus the `/api/birthdays/[occurrenceId]/flyer` access route. Public publication requires both birthday visibility and the separate public opt-in.
- Added `birthdays:manage` to the RBAC catalog for Super Administrators and general campus administrators. Admin and Super Admin birthday pages now support scoped generation, regeneration, publish/hide, exclusion and template publishing.
- The maintenance cron publishes eligible birthdays hourly, then sends the existing idempotent self, community and scoped admin notifications. Failed storage generation is retried after a cooldown and does not remove an existing published flyer.
- Added birthday flyer unit tests and celebration integration tests for public opt-in filtering, storage failure, public/self/admin access, cross-campus denial, popup claim-once behaviour and publication scope.

## Username identity, verification and member portal refinements — 2026-12-19

- Restored required email verification. Registration creates one unverified account, sends a single-use six-digit code, blocks sign-in until it is accepted, and signs the member in so verification leads straight into onboarding. Resend is rate-limited and reused codes are rejected.
- `/register` now collects only full name, email, username and password. Campus, department, level, phone, gender, location, birthday and photograph move to the five-step `/onboarding` flow.
- Usernames are normalized and unique at the database level. Login accepts one identifier field for either email or username; redirects follow the account state (verify, onboarding, dashboard).
- Member Directory defaults to compact one-line rows; the card grid is an explicit `?view=grid` choice. `/directory/[memberId]` keeps the Members Directory navigation item active, and the legacy `/member/:memberId` path redirects there.
- Member header shows only the profile-photo account trigger; the expanded sidebar bottom shows the signed-in member. Member tables no longer expose bulk-selection controls.
- Settings exposes read-only username, email, campus and gender alongside editable phone, department, level, location, birthday and profile photo. Password changes remain under Security.
- Attendance is a dashboard with shared KPI cards, upcoming sessions, recent activity, programme breakdown and date filters. A joint-campus programme counts once per member session in the KPI totals. DCG adds loading and retryable error states.
- Filter toolbars keep a visible Apply filters button outside More Filters. The Grid/List switcher is unboxed, right aligned and defaults to List. The directory Forum column shows the family name only.

## Username identity and progressive onboarding — 2026-12-19

- Added `User.username`, `User.usernameNormalized` and `User.onboardingCompletedAt` through migration `20261219000000_username_and_onboarding`. Usernames are case-insensitive, format-checked in PostgreSQL and unique through the normalized value.
- Registration now creates an unverified account with a username and sends a single-use email code. The member portal stays gated until the code is accepted and progressive onboarding is complete; general membership still activates automatically and no administrator approval is required.
- Member login accepts either the email address or the username. Administrator login resolves the same identifier before showing the member's active positions.
- Replaced the multi-step registration form with a dedicated registration form and a separate `/onboarding` profile form. Existing verified, complete profiles are marked as onboarded by the migration.
- Check-in success now lands on `/attendance/check-in?checkedin=1` so the confirmation is visible after both the attendance form and the QR check-in form. Duplicate check-ins and audit records are unchanged.
- Made the directory card overlay clickable and kept the explicit "View member" action reliable for keyboard and test use.
- Added unit tests for username validation and integration coverage for identifier login and required email verification, plus E2E onboarding coverage. Playwright disables login rate limiting for its own web server so the serial journeys can sign in repeatedly.

## Approved tag system, public contact cards, auth surface and database URLs — 2026-12-17

- Replaced the tag catalogue with the approved flat set: President, Vice President, General Secretary, Asst General Secretary, Financial Secretary, Treasurer, Sister & Welfare Cord, Brothers Cord, FYB Cord, Unit Cord, Family LC, Unit Exco and Family Exco. Campus-scoped tags append `GK` or `BOSSO`.
- Retired `Campus Exco`, `Level Cord`, `Sisters Cord` and `Welfare Cord`. The Sister & Welfare Cord is now one combined `SISTER_WELFARE_CORD` tag. The FYB Cord remains a dual designation on the same 500L Family LC person and family-head record.
- Added migration `20261217100000_approved_designation_tags`, which renames retained tags, merges Sister/Welfare assignments, removes obsolete/custom tags and updates existing campus position and Press/Media unit labels.
- Updated leadership cards, member directory filters, admin leadership tables, assignment dialogs, public council cards and member profile tags to the approved labels.
- Added call, WhatsApp and email actions to public executive cards. Actions render only when the stored phone or email can produce a valid link; phone numbers are not printed as visible text.
- Reworked `AuthShell` into a fixed split image/form composition. The page no longer scrolls; only the form column scrolls. Auth pages use the public warm palette and dark-theme overrides, with the title and form header kept inside the scrolling card.
- Updated the database configuration: `DATABASE_URL_POOLED` is the normal runtime connection and `DATABASE_URL` is the direct connection for Prisma migrations, seeds and `pg_dump`. Updated `.env.example`, environment, deployment and README guidance.
- Added tests for approved tag labels, retired-tag absence, contact action helpers, auth surface source and pooled database configuration.

## Unified architecture and database consolidation — 2026-12-16

- Consolidated GK and Bosso into one PostgreSQL database with one Prisma client. Removed `gkPrisma`, `bossoPrisma`, `getCampusPrisma()`, `allCampusPrismas()` and the campus-specific connection variables.
- One member identity and one Better Auth session store now serve both campuses. Campus remains a record attribute.
- Added `ProgramSession` so one program can hold a GK session and a Bosso session. Attendance sessions are bound to a program session and carry a campus.
- Added `ProgramScope.BOTH_CAMPUSES`, shared announcements and cross-campus attendance eligibility.
- Made email verification optional; registration activates general membership immediately and opens the member dashboard after the profile photo step.
- Prayer requests now use one shared inbox visible to the authorised Prayer Unit teams on both campuses. Public prayer intake requires an email address.
- External service requests require a phone number.
- Updated environment template, CI, deployment docs and README for the single database.

## Birthday system

- Added optional birthday day/month fields to member profiles, registration and settings. Birth years are never collected or stored; a database check constraint keeps the two fields consistent.
- Added member birthday visibility and birthday notification preferences.
- Added `/birthdays` with today, this week, same-birthday and monthly sections, plus compact birthday cards on the member dashboard.
- Added scoped birthday views at `/admin/birthdays` and `/super-admin/birthdays`, with campus, unit, forum and gender filtering.
- Added idempotent daily birthday notifications for the celebrant, the campus community and authorized administrators.
- Added birthday badges to member profile and directory cards when the birthday is today and visible.

## 0.5.4 — 2026-12-14 (prayer access and URL standardisation)

- Granted `prayer:manage` to the campus President, Vice-President and General Secretary, and to the Unit Head role at unit scope. Only the Prayer Cord passes the Prayer Unit scope check. AGS remains excluded. Added migration `20261214100000_prayer_request_management_permissions` and a permanent-deletion guard that remains Super Administrator-only.
- Standardised campus URLs to `/campuses/[campusKey]`, `/admin/campuses/[campusKey]` and `/super-admin/campuses/[campusKey]`. Campus keys are lowercase. Legacy singular `/campus/*`, `/admin/campus/*` and `/super-admin/campus/*` paths permanently redirect with the query string preserved.
- Fixed the campus services route. `/campus/GK/services?updated=1` now reaches `/admin/campuses/gk/services?updated=1` and shows the success state. The campus catch-all maps services, prayer requests, reports, settings, training, audit, notifications, forum promotion, account deletion and DCG pages.
- Renamed forum promotion to `/admin/forum-promotion` and `/super-admin/forum-promotion`; `/admin/forums`, `/admin/cohorts` and the campus `forums` paths redirect. `/admin/families` remains the forum/family record collection.
- Added `/prayer` → `/prayer-request` and `/admin/super-login` → `/super-admin/login` redirects. Removed the ordinary-admin system, deleted-account and cohort routes; those surfaces are Super Administrator-only or superseded.
- Added `docs/ROUTES.md`, route helper coverage and tests for prayer permissions, campus redirects, services rendering and public prayer aliases.

## 0.5.3 — 2026-12-13 (notification, email table and image refinements)

- Routed the header notification bell through the active workspace: member inbox at `/notifications`, ordinary administration at `/admin/notifications`, and the Super Administrator system inbox at `/super-admin/system/notifications`.
- Reworked the member notification inbox into compact full-width row buttons. Opening a row shows the complete message in the existing detail dialog; long previews stay on one line with ellipsis, and category and time remain visible at mobile widths.
- Kept the Super Administrator notification history as a compact table with fixed column widths and contained horizontal scrolling, so the page itself never develops horizontal overflow.
- Refined the Super Administrator email-delivery table with compact rows, single-line subject and template previews, fixed columns, readable created timestamps, masked recipients and a contained horizontal scroll area on narrow screens.
- Added `notificationDestination()` so notification routing follows the active workspace instead of hard-coded hrefs in each layout.
- Added shared image presentation presets and `fit`/`position` controls to profile, program, hero and attachment images. Portraits use a 4:5 frame with a face-aware crop; logos, full event images and document previews use `contain` where the complete image matters.
- Reused authentic NIFES FUTMinna website photography for the homepage, About, Leadership, Programs, Announcements, Gallery and Units pages, and added eight unit group photographs from the existing official website. Images are local WebP assets with recorded source URLs; no speculative or stock imagery was added.
- Fixed the authenticated shell's main column so wide tables scroll inside their own container instead of widening the page.
- Added unit coverage for notification destinations and image presets, plus browser coverage for workspace-specific notification links, one-line previews, contained email-table scrolling, protected notification routes and refreshed public imagery.

## 0.5.2 — 2026-12-12 (member portal corrections and public profile photos)

- Blocked `/register` while the browser already has an active member session; the page now offers a sign-out action instead of silently replacing the account.
- Added a signed-in session guard that follows an explicit sign-out in another tab through `/api/session` on focus and at intervals.
- Reordered the member Community menu to open **My Forum**, **My Unit** and **My DCG** directly before the member directory. `/dcg` redirects to the active cell, or to discovery when there is no active cell.
- Enforced one active DCG cell per member with a partial unique index and an explicit transfer path; joining another cell ends the previous active membership.
- Made profile photos public member-facing identifiers. `/api/members/[userId]/photo` serves legacy private `PROFILE_PHOTO` records but still refuses non-profile, quarantined and inactive-account files.
- Removed visible phone-number text and hover tooltips from public leadership cards while keeping call and WhatsApp actions functional.
- Added server-side Sharp image compression for profile and content images, with a browser-side optimisation pass, configurable limits and PDF pass-through.
- Fixed the directory query so active unit and family membership status is selected; Unit Head, Unit Exco and Family Exco positions and classifications now render correctly.
- Added unit, integration and end-to-end coverage for registration blocking, cross-tab sign-out, DCG discovery, public photos, phone-free leadership cards, image optimisation and one-active-cell transfer.

## 0.5.1 — 2026-12-11 (leadership classification and position-based discovery)

- Added `positionTitle` to unit and family memberships for official non-head executive positions.
- Added `Unit Exco`, `Family Exco`, `Level Cord` and `Campus Exco` classification tags. Unit Heads are Campus Excos; every Forum Head is a Level Cord; the 500L Forum Head also holds FYB Cord and Campus Exco on the same person. *(Superseded by the 2026-12-17 approved tag catalogue.)*
- Added unit and family executive management with position-title validation, audit records and no automatic administrative access.
- Extended `/directory` with position, classification, unit, family and level searches, classification filters and campus-aware all-campus merging.
- Added a campus leadership directory covering Unit Heads, Unit Excos, Level Cords and Family Excos.
- Added migration `20261211100000_leadership_classification` with backfill for existing Unit Heads and Forum Heads.

## 0.5.0 — 2026-12-07 (email design system, code-only verification and action menu)

- Rebuilt every outgoing email on one table-based, inline-styled template system with NIFES branding, responsive mobile rules, Outlook fallback, plain-text output, contact details and official social links.
- Added `emailAppUrl()`, `emailUrl()` and `emailLandingUrl()` so every email link uses the deployed production app, never localhost, and notification calls-to-action do not expose internal record IDs. Localhost links are rewritten to `https://nifesfutminna.vercel.app`; the footer keeps the official `nifesfutminna.com.ng` website.
- Routed membership, appointment, program, announcement, service, account-deletion, security and administrative notifications through the shared template system.
- Email verification is code-only. Verification emails contain a single-use 6-digit OTP and no links; `/verify-email/confirm` and `/verify-email/success` were removed. OTP expiry, resend limits, rate limiting and single-use validation are unchanged.
- Refined the floating row action menu with anchored absolute positioning, viewport-edge handling, transitions, keyboard navigation and clearer destructive states.

## 0.4.9 — 2026-12-07 (forum promotion, list-first UI and Super Admin namespace)

- Renamed the family-facing product language to **forum** across member, admin, public and documentation surfaces.
- Moved the academic level from the shared `FamilyIdentity` to each `CampusFamily`, so GK and Bosso advance independently. Added migration `20261207090000_forum_family_academic_level`.
- Reworked forum promotion to advance the forum record and its members together. Forums are never renamed or merged, Forum Heads are not skipped, and a 100L **Freshers** forum is created when a campus has no 100L forum left.
- Added `/admin/forums` and redirected `/admin/cohorts` to it. The promotion preview now lists affected forums and their resulting levels. Superseded in 0.5.4 by `/admin/forum-promotion`.
- Replaced grid/profile-card directories with list-first tables and compact person rows. Added a portal-based row action menu so actions no longer change row height or overflow the table.
- Added campus tabs to the public leadership page so only one campus council is displayed at a time.
- Moved all Super Administrator surfaces under `/super-admin`, with `/super-admin/login`, `/super-admin` and wrappers for system tools. Old `/admin/super-login` links redirect safely.
- Superseded: the link-first verification flow and `/verify-email/confirm` route were removed. Verification is code-only again; see the latest entry.
- Added integration coverage for campus-isolated forum promotion and the FYB Cord dual designation.

## 0.4.8 — 2026-12-06 (100L family name)

- Renamed the 100L family to **Shalom** across seed data, public content and documentation.
- Added a migration that renames the existing `FamilyIdentity` record without changing campus family groups or memberships.

## 0.4.7 — 2026-12-06 (reminders, follow-up, forum rollover and certificates)

- Raised the Server Action body limit to 6 MB so 5 MB profile photos no longer fail with a 1 MB error. Production uploads are now constrained by Vercel's 4.5 MB function request limit.
- Added idempotent program reminders within 24 hours and 2 hours of a program, sent through in-app notifications and email.
- Added `.ics` calendar downloads for eligible members.
- Added an attendance follow-up page that lists non-attendees and ranks consecutive absences across recent sessions of the same program.
- Added a preview-first forum promotion tool that updates academic level and family membership while preserving old family memberships as `LEFT`.
- Added training completion records, verifiable certificate codes, member certificate downloads and public certificate verification.
- Added unit and integration coverage for reminders, attendance streaks and certificates.

## 0.4.6 — 2026-12-06 (required profile photo)

- Registration now requires a profile picture (JPG, PNG or WebP, maximum 5 MB) before the account is created.
- Added `/complete-profile`, a required upload step for existing members and for any registration where storage was temporarily unavailable.
- The member layout sends verified members without a photo to `/complete-profile` before opening the dashboard.
- Added photo validation before account creation and kept upload failures recoverable without losing the account.

## 0.4.5 — 2026-12-06 (larger member cards and selective audit cleanup)

- Enlarged member cards on the public leadership page, My Unit, My Family and the admin member directory, with larger portraits.
- Added scoped member-photo delivery: the owner, authorised administrators, and members who share an active unit or family can view a profile photo. Superseded by 0.5.2: profile photos are now public member-facing identifiers.
- Replaced the oversized audit, email and notification cleanup cards with compact collapsible panels.
- Added per-row audit selection, select-all-on-page and a From/Until range to the audit cleanup form. Selected rows take precedence over the date range.
- Added negative integration coverage for member-photo access and selected audit-entry deletion.

## 0.4.4 — 2026-12-06 (email verification codes)

- New registrations receive a single-use 6-digit email verification code and cannot open the member dashboard until the code is accepted.
- Better Auth email OTP stores codes hashed, expires them after 10 minutes, limits attempts and rate-limits resends.
- Added `/verify-email` with code entry, resend, expiry handling, rate-limit messaging and spam-folder guidance.
- Existing accounts are grandfathered by migration so current members are not locked out on deployment.
- Password reset remains a link-based flow.
- Rebuilt all transactional email templates on a shared inline-styled layout with more explanatory copy, while keeping HTML below the 100 KB clipping guard.
- Added unit coverage for template content and size, plus integration coverage for valid and invalid verification codes.

## 0.4.3 — 2026-12-05 (member views, leadership page and announcement delegation)

- Renamed the member pages to My Unit and My Family, listed every active member, and added a switcher for members with multiple units or families.
- Added List and Grid member views to the admin member directory, My Unit and My Family.
- Added announcement-only Unit/Family Executive appointments. Heads appoint a tag and scoped role; leaving, removal or reassignment ends the access automatically.
- Allowed Unit/Forum Heads and announcement executives to permanently delete announcements in their own scope; campus-wide and DCG announcements remain Super Administrator-only.
- Added the public `/leadership` page with live GK and Bosso council cards, portraits, positions and published contact details.
- Split sent-email records from in-app notifications in bulk cleanup, and added focused clear actions on the audit, email and notification pages.
- Compacted member notification cards.
- Added integration coverage for announcement delegation and negative deletion scope, plus public leadership e2e coverage.

## 0.4.2 — 2026-12-05 (bulk cleanup)

- Added Super Administrator bulk cleanup for users, sessions, audit logs, DCG groups, announcements, programs, notifications and stored files.
- Added campus and creation date/time filters with a matching-count preview.
- Added a required reason, exact confirmation phrase, transactional deletion, Cloudinary deletion-job queuing and a `system.bulk_cleanup` audit entry.
- Added unit guard tests and an integration test for campus isolation, DCG dependency removal, sessions, audit logs, notifications and user deletion.

## 0.4.1 — 2026-12-05 (campus grouping and editor fix)

- Grouped the admin Units page into the nine canonical units, each showing its GK and Bosso group separately.
- Grouped the admin Families page into the five forum families, each showing its GK and Bosso group separately.
- Added campus labels to programs, announcements, attendance sessions, service requests and report summaries.
- Fixed the rich text preview sanitizer so it processes the parsed body instead of replacing the document element.
- Added a favicon and a regression test for the Super Administrator content editors.

## 0.4.0 — 2026-12-05 (deletion controls and scrollbars)

- Styled all scrollbars with transparent tracks and translucent theme-aware thumbs.
- Added Super Administrator permanent deletion for DCG cells, units, campus families, announcements, programs and member accounts, with audit logging, confirmation dialogs and dependency guards.
- Added negative authorization tests proving scoped administrators cannot purge records.
- Added smoke coverage for deletion cascades and Cloudinary cleanup queuing.

## 0.3.1 — 2026-12-05 (reference data update)

- Named the 100L family, replacing its temporary placeholder; the current name is **Shalom** (renamed in 0.4.8) across seed data, public content and documentation.
- Renamed the **Press/Media** unit to **Press** while retaining the Press Cord head designation and the internal `PRESS_MEDIA` key. *(Superseded by the 2026-12-17 approved tag catalogue, which restores **Press/Media** and **Press/Media Cord**.)*
- Reset operational data while preserving campuses, units, families, leadership positions, roles, permissions, tags, service types and system settings.

## 0.3.0 — 2026-12-05 (platform management, publishing, cleanup and reporting)

- Added a Super Administrator control centre with grouped navigation for people, operations, communications, security, reports and infrastructure.
- Added a rich-text composer for announcements and programs, with server-side `sanitize-html` allow-listing, previews, multiple image/PDF attachments, ordering, expiry, pinning and publish/draft states.
- Linked programs to one optional announcement. Program details now show schedule, linked announcement, attachments, attendance sessions, activity history and exports.
- Added real report exports: scoped datasets rendered as CSV, XLSX (ExcelJS) and PDF (pdf-lib). Formula injection is neutralised; contact and gender restrictions carry into exports; every generation is audited.
- Added durable `AssetDeletionJob` cleanup for Cloudinary, retry backoff, account-deletion asset selection, orphan candidate detection and a cleanup/health reconciliation page.
- Added `EmailDeliveryRecord` tracking with provider acceptance, bounded retries, deduplication, failure display and Super Administrator retry.
- Added deleted-account inspection and anonymisation safeguards: active directories exclude `DEACTIVATED` users, PII is removed from audit samples and email payloads, and organisational files survive account deletion.
- Added notification history and expanded storage monitoring with live Cloudinary usage separated from indexed metadata and snapshots.
- Added tests for rich-text sanitization, CSV/XLSX/PDF rendering, spreadsheet formula injection, report authorization and account-deletion asset selection.

## 0.2.6 — 2026-12-05 (authenticated UI and light/dark themes)

- Redesigned the shared member and admin shell: fixed desktop sidebar, collapsible icon rail, mobile drawer, sticky top bar, breadcrumb, page title, notifications and profile menu.
- Added a light/dark theme toggle persisted in `localStorage`, applied before paint, with system-preference fallback. Theming is scoped to `.app-theme`; public and auth pages keep their existing identity.
- Added semantic application colour tokens and dark-safe mappings for legacy Tailwind utilities used by existing admin forms and tables.
- Reworked the member overview into a focused workspace with upcoming programs, announcements, attendance, fellowship summary, profile strength, pending applications, quick actions and recent notifications.
- Added role/scope context to the admin overview and standardised page headers, notices and feedback across admin pages.
- Made the admin member directory responsive: table on desktop, cards on mobile, with preserved contact and gender restrictions.
- Added Playwright coverage for theme persistence, keyboard toggling, public-site isolation, mobile navigation and desktop sidebar collapse.
- Documented the UI system in `docs/UI_AND_THEMING.md`.

## 0.2.5 — 2026-12-05 (system actor attribution)

- Fixed `AuditLog_actorId_fkey` failures when the environment Super Administrator performed audited actions. Audit entries now use `actorId: null`, `actorType: "SYSTEM"` and `actorLabel: "super_admin"`.
- Routed every administrative write through `actorAuditFields()` / `actorUserId()` so the environment identity is never written into a `User` foreign key.
- Made `Program.createdById`, `Announcement.createdById`, `AttendanceSession.openedById` and `AttendanceCorrection.actorId` nullable for system-attributed records; member and campus-created records are unchanged.
- Raised the account-deletion transaction timeout so remote PostgreSQL latency cannot expire the anonymisation transaction.
- Added an integration regression test covering Super Administrator DCG and program creation.

## 0.2.4 — 2026-12-05 (Prisma client generation in builds)

- `npm run build` now runs `prisma generate` before `next build`.
- Added a `postinstall` Prisma generation step for fresh installs and CI.
- Documented the deployment stale-build-cache remedy for Prisma relation type errors.
- Serialized Vitest files and raised hook timeouts so PostgreSQL integration suites do not contend for the same records.

## 0.2.3 — 2026-12-05 (administrator authentication separation)

- Added a dedicated member-based administrator login at `/admin/login`: existing email/password, active position lookup, signed HTTP-only admin-context cookie and position-scoped redirect.
- Added an environment-only Super Administrator login at `/super-admin/login` using `SAU`/`SAP`; no database administrator account is created.
- Moved protected admin pages under an `(protected)` route group; `/admin` now redirects unauthenticated visitors to `/admin/login`.
- Added live admin-context revalidation so ending a role assignment removes access immediately.
- Added member administration pages for assigning and revoking campus, unit and family positions, with tag/role/leadership synchronisation and history.
- Restricted assignment authority to campus President, campus Vice-President and Super Administrator; self-assignment is rejected.
- Added `AuditLog.actorLabel` so environment Super Administrator actions are attributable without a member foreign key.
- Added unit, integration and Playwright smoke coverage for credentials, signed sessions, assignment authority, revocation, audit labels and login routes.
- Updated README, role/permission, admin, environment, deployment, security, data-model and testing documentation.

## 0.2.2 — 2026-12-05 (member and admin portal completion)

- Added a unified member settings area for profile details, profile photo, notification preferences and account deletion requests.
- Added the account deletion request workflow: request, withdraw, scoped review, rejection, approval with anonymisation, self-review prevention and audit preservation.
- Added an admin deletion review queue and `accounts:deletion.review` permission for the four general campus administrators and Super Administrator.
- Added scoped admin applications, units and families overview pages, plus permission-aware admin navigation and dashboard summaries.
- Added member membership overview and public profile pages; tightened page metadata and dashboard copy.
- Added PostgreSQL-backed integration tests for the deletion workflow and documented the new permissions and settings flows.

## 0.2.1 — 2026-12-05 (styling fix)

- Fixed the missing PostCSS/Tailwind pipeline: utility classes were previously not generated, so pages rendered essentially unstyled.
- Added explicit Tailwind source scanning and brand design tokens.
- Refreshed the public homepage, header/footer, cards, login, registration, member dashboard and admin navigation.

## 0.2.0 — 2026-12-05 (alignment with the current System Guide)

- Removed Google Drive storage, Resend and SMTP2GO. Cloudinary and Gmail SMTP are the selected providers behind replaceable interfaces.
- Removed central/zonal structures, student verification, `UNIT_EXEC`/`FAMILY_EXEC` roles and the separate FYB appointment.
- Added designations/tags distinct from permissions, including the FYB Cord dual designation and the Sisters and Welfare Cord dual designation.
- Added gender-scoped Brothers/Sisters permissions enforced in the authorization core.
- Added Cloudinary storage validation, private file delivery, metadata, audit and usage snapshots.
- Added Gmail SMTP notification provider with delivery records and failure handling.
- Added announcement audience rules and publishing authority.
- Added public site pages and member routes; member programs/announcements moved under `/dashboard` to avoid route conflicts.
- Added reference-data seed for campuses, roles, permissions, tags, Main House positions, nine units per campus, five family identities and per-campus family groups.
- Added unit/family/member scoping to member reads and file access.
- Added tests for RBAC, gender cords, dual designations, announcements, storage, membership rules and Gmail configuration.
- Fixed TypeScript, ESLint and production build issues; build and tests pass.

## 0.1.0 — 2026-12-04 (initial foundation)

- Initial Next.js/Prisma/Better Auth foundation, public site, member portal, admin pages, attendance, services and audit.
